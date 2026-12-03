"""Accuracy test, part three: account health, retention and Account 360, recalculated."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from accuracy import MONEY, RATIO, Audit, Truth, day_of, matches, median, rows, share
from accuracy_revenue import PARTS, Money, month_of
from sendfast_gen.world import add_months, month_end, opt, stable_id

# The written thresholds (Stage 5 definitions, PLAN.md Stage 3).
DROP, FAILING, MIN_TXNS, SILENT_DAYS, SLOW_DAYS = 0.5, 0.10, 20, 60, 45


def half_up(x: float) -> int:
    return int(Decimal(repr(x)).quantize(Decimal(1), rounding=ROUND_HALF_UP))


class Lives:
    """Each customer's lifecycle and month-by-month health."""

    def __init__(self, m: Money):
        t, w = m.t, m.t.world
        self.m = m
        info = w.accounts.set_index("account_id")
        paid: dict[int, list[date]] = defaultdict(list)
        for (account, day, _, _), v in m.daily.items():
            if v.get("succeeded"):
                paid[account].append(day)
        won_dates: dict[int, date] = {}
        for o in w.opps[w.opps["is_won"]].itertuples():
            d = o.observed_close_date
            won_dates[o.account_id] = min(d, won_dates.get(o.account_id, d))
        self.life: dict[int, dict[str, Any]] = {}
        for c in w.customers.itertuples():
            a = c.account_id
            if a not in m.account:
                continue
            lost = bool(c.unmatchable)
            live, end = opt(c.live_date), opt(c.contract_end)
            won = None if lost else won_dates.get(a)
            first = min(paid[a]) if paid[a] else None
            last = max(paid[a]) if paid[a] else None
            activation = None
            if live is not None and live >= w.start and first and won:
                activation = (first - won).days
            churn_type = churn_date = None
            if end is not None:
                churn_type, churn_date = "contract", end
            elif last is not None and last <= t.as_of - timedelta(days=SILENT_DAYS):
                churn_type, churn_date = "silent", last
            billing = stable_id("cus_", a)
            self.life[a] = {
                **m.account[a],
                "key": f"billing:{billing}" if lost else str(a),
                "world_id": a,
                "name": None if lost else info.at[a, "name"],
                "country": None if lost else info.at[a, "country"],
                "industry": None if lost else opt(info.at[a, "industry"]),
                "live": live,
                "end": end,
                "won": won,
                "activation": activation,
                "churn_type": churn_type,
                "churn_date": churn_date,
            }
        self.by_key = {v["key"]: v for v in self.life.values()}
        monthly: dict[tuple[int, date], Counter] = defaultdict(Counter)
        for (account, day, _, _), v in m.daily.items():
            monthly[(account, month_of(day))].update(v)
        self.monthly = monthly
        self.health: dict[tuple[str, date], dict[str, Any]] = {}
        for a, v in self.life.items():
            if v["live"] is None:
                continue
            month = max(month_of(v["live"]), w.start)
            stop = month_of(v["end"]) if v["end"] else month_of(t.as_of)
            history: list[tuple[float, float]] = []
            while month <= stop:
                cell = monthly.get((a, month), Counter())
                net = m.revenue.get((a, month), {}).get("net", 0.0)
                prior = history[-3:]
                avg_vol = sum(x for x, _ in prior) / 3 if prior else None
                avg_rev = sum(y for _, y in prior) / 3 if prior else None
                txn, failed, volume = cell["txn"], cell["failed"], cell["volume"]
                rate = failed / txn if txn else None
                trend = volume / avg_vol if avg_vol else None
                dropped = bool(avg_vol) and volume < DROP * avg_vol
                failing = txn >= MIN_TXNS and failed / txn > FAILING
                eligible = v["live"] < add_months(month, -3) and (
                    v["end"] is None or v["end"] > month_end(month)
                )
                risk = eligible and (dropped or failing)
                score = 100 - min(50, half_up((rate or 0) * 500))
                if trend is not None and trend < 0.8:
                    score -= min(50, half_up((1 - trend) * 100))
                reason = None
                if risk:
                    if volume == 0:
                        reason = "Stopped paying"
                    elif dropped and failing:
                        reason = "Volume down and failures high"
                    else:
                        reason = "Volume down" if dropped else "Failures high"
                status = "healthy"
                if risk:
                    status = "at_risk"
                elif (rate or 0) > 0.06 or (trend is not None and trend < 0.8):
                    status = "watch"
                self.health[(v["key"], month)] = {
                    "volume_usd": volume,
                    "avg_volume_prev_3m_usd": avg_vol,
                    "volume_trend": trend,
                    "failure_rate": rate,
                    "txn_count": txn,
                    "is_at_risk": risk,
                    "revenue_at_risk_usd": (avg_rev or 0.0) if risk else 0.0,
                    "risk_reason": reason,
                    "health_score": max(0, score),
                    "health_status": status,
                    "net_revenue_usd": net,
                    "life": v,
                }
                history.append((volume, net))
                month = add_months(month, 1)


def risk_cards(lv: Lives, a: Audit, f: dict) -> None:
    month = month_of(date.fromisoformat(f.get("date_to", "2026-10-31")))
    here = {
        key: h
        for (key, m), h in lv.health.items()
        if m == month
        and all(matches(h["life"][k], f[k]) for k in ("segment", "owner_id") if k in f)
    }
    risky = {k: h for k, h in here.items() if h["is_at_risk"]}
    value = sum(h["revenue_at_risk_usd"] for h in risky.values())
    c = "revenue_at_risk"
    a.eq(c, "revenue_at_risk_usd", f, value, rows(c, f)[0]["revenue_at_risk_usd"], MONEY)
    c = "health_mix"
    mix = Counter(h["health_status"] for h in here.values())
    got = {r["health_status"]: r["accounts"] for r in rows(c, f)}
    a.eq(c, "statuses", f, dict(mix), got)
    # The drill-down behind the health bar: every live account with its status.
    c = "health_accounts"
    got = {str(r["account_id"]): r for r in rows(c, f)}
    a.eq(c, "accounts", f, sorted(map(str, here)), sorted(got))
    for key, h in here.items():
        r = got.get(str(key))
        if r is None:
            continue
        at = {**f, "account": key}
        a.eq(c, "health_status", at, h["health_status"], r["health_status"])
        a.eq(c, "health_score", at, h["health_score"], r["health_score"])
        for name in ("volume_usd", "net_revenue_usd"):
            a.eq(c, name, at, h[name], r[name], MONEY)
        for name in ("volume_trend", "failure_rate"):
            a.eq(c, name, at, h[name], r[name], RATIO)
    c = "accounts_at_risk"
    got = {str(r["account_id"]): r for r in rows(c, f)}
    a.eq(c, "accounts", f, sorted(risky), sorted(got))
    for key, h in risky.items():
        r = got.get(key)
        if r is None:
            continue
        at = {**f, "account": key}
        a.eq(c, "risk_reason", at, h["risk_reason"], r["risk_reason"])
        a.eq(c, "txn_count", at, h["txn_count"], r["txn_count"])
        for name in ("volume_usd", "avg_volume_prev_3m_usd", "revenue_at_risk_usd"):
            a.eq(c, name, at, h[name], r[name], MONEY)
        for name in ("volume_trend", "failure_rate"):
            a.eq(c, name, at, h[name], r[name], RATIO)
    c = "revenue_at_risk_by_rep"
    per: dict[Any, list[float]] = defaultdict(list)
    for h in risky.values():
        per[h["life"]["owner_id"]].append(h["revenue_at_risk_usd"])
    got = {r["owner_id"]: r for r in rows(c, f)}
    a.eq(c, "reps", f, sorted(map(str, per)), sorted(map(str, got)))
    for owner, values in per.items():
        r = got.get(owner, {})
        at = {**f, "rep": owner}
        a.eq(c, "accounts", at, len(values), r.get("accounts"))
        a.eq(c, "revenue_at_risk_usd", at, sum(values), r.get("revenue_at_risk_usd"), MONEY)


def retention_cards(lv: Lives, a: Audit, f: dict, month: date) -> None:
    m, t = lv.m, lv.m.t
    chosen = [
        v
        for v in lv.life.values()
        if all(matches(v[k], f[k]) for k in ("segment", "lead_source") if k in f)
    ]
    at = {**f, "date_to": str(month_end(month))}
    before = add_months(month, -12)
    base = [v for v in chosen if v["live"] and v["live"] < add_months(month, -11)]
    now = {v["world_id"]: m.revenue.get((v["world_id"], month), {}).get("net", 0.0) for v in base}
    then = {v["world_id"]: m.revenue.get((v["world_id"], before), {}).get("net", 0.0) for v in base}
    past = sum(then.values())
    for c, current in (
        ("nrr", sum(now.values())),
        ("grr", sum(min(now[k], then[k]) for k in now)),
    ):
        a.eq(c, c, at, share(current, past), rows(c, at)[0][c], RATIO)

    c = "activation_days"
    for period in ({}, {"date_from": "2025-01-01", "date_to": "2025-12-31"}):
        g = {**f, **period}
        values = [
            v["activation"]
            for v in chosen
            if v["activation"] is not None
            and v["won"] is not None
            and Truth.within(v["won"], period)
        ]
        a.eq(c, c, g, median(values), rows(c, g)[0][c], RATIO)

    c = "churn_by_activation_speed"
    per: dict[str, list[bool]] = defaultdict(list)
    for v in chosen:
        if v["activation"] is not None and v["live"] >= t.world.start:
            speed = "fast" if v["activation"] <= SLOW_DAYS else "slow"
            per[speed].append(v["churn_type"] is not None)
    got = {r["activation_speed"]: r for r in rows(c, f)}
    a.eq(c, "speeds", f, sorted(per), sorted(got))
    for speed, flags in per.items():
        r = got.get(speed, {})
        g = {**f, "speed": speed}
        a.eq(c, "accounts", g, len(flags), r.get("accounts"))
        a.eq(c, "churned_accounts", g, sum(flags), r.get("churned_accounts"))
        a.eq(c, "churn_rate", g, sum(flags) / len(flags), r.get("churn_rate"), RATIO)


def cohorts(lv: Lives, a: Audit, f: dict) -> None:
    m, t = lv.m, lv.m.t
    cells: dict[tuple[str, int], list] = defaultdict(list)
    sizes: Counter = Counter()
    # The list behind the grid (owner, 2026-12-02): (account, month) -> how it stood then.
    listed: dict[tuple[str, int], tuple] = {}
    if not hasattr(lv, "pay_days"):
        days: dict[int, list[date]] = defaultdict(list)
        for (account, day, _, _), cell in m.daily.items():
            if cell.get("succeeded"):
                days[account].append(day)
        lv.pay_days = {k: sorted(v) for k, v in days.items()}
    for v in lv.life.values():
        if v["live"] is None or v["live"] < t.world.start:
            continue
        if not all(matches(v[k], f[k]) for k in ("segment", "lead_source") if k in f):
            continue
        live = month_of(v["live"])
        cohort = f"{live.year}Q{(live.month - 1) // 3 + 1}"
        sizes[cohort] += 1
        base = m.revenue.get((v["world_id"], add_months(live, 1)), {}).get("net", 0.0)
        has_base = add_months(live, 1) <= month_of(t.as_of)
        month, k, so_far = live, 0, 0
        paid_days = lv.pay_days.get(v["world_id"], [])
        while month <= month_of(t.as_of):
            paid = lv.monthly.get((v["world_id"], month), {}).get("succeeded", 0)
            active = paid > 0 and (v["end"] is None or v["end"] >= month)
            net = m.revenue.get((v["world_id"], month), {}).get("net", 0.0)
            cells[(cohort, k)].append((active, net, base if has_base else None))
            if k <= 12:
                so_far += active
                month_end = add_months(month, 1) - timedelta(days=1)
                last = max((d for d in paid_days if d <= month_end), default=None)
                if active:
                    status = "active"
                elif v["end"] is not None and v["end"] < month:
                    status = "contract_ended"
                else:
                    status = "quiet" if last else "not_started"
                listed[(v["key"], k)] = (
                    cohort, status, str(last), round(net, 2),
                    round(base, 2) if has_base else None, so_far,
                    v["churn_type"], str(v["churn_date"]), str(v["live"]),
                )  # fmt: skip
            month, k = add_months(month, 1), k + 1
    c = "cohort_retention_grid"
    complete = {
        key: group for key, group in cells.items() if key[1] <= 12 and len(group) == sizes[key[0]]
    }
    got = {(r["cohort_quarter"], r["months_since_live"]): r for r in rows(c, f)}
    a.eq(c, "cells", f, sorted(complete), sorted(got))
    to_date: Counter = Counter()
    for key in sorted(complete):
        group, r = complete[key], got.get(key, {})
        at = {**f, "cell": key}
        active = sum(x[0] for x in group)
        net = sum(x[1] for x in group)
        to_date[key[0]] += net
        bases = [x[2] for x in group if x[2] is not None]
        a.eq(c, "cohort_accounts", at, sizes[key[0]], r.get("cohort_accounts"))
        a.eq(c, "active_accounts", at, active, r.get("active_accounts"))
        a.eq(c, "logo_retention", at, active / sizes[key[0]], r.get("logo_retention"), RATIO)
        a.eq(c, "net_revenue_usd", at, net, r.get("net_revenue_usd"), MONEY)
        a.eq(c, "revenue_to_date_usd", at, to_date[key[0]], r.get("revenue_to_date_usd"), MONEY)
        a.eq(c, "nrr", at, share(net, sum(bases)) if bases else None, r.get("nrr"), RATIO)
        a.eq(c, "inactive_accounts", at, len(group) - active, r.get("inactive_accounts"))
        base_sum = sum(bases) if bases else None
        a.eq(c, "base_revenue_usd", at, base_sum, r.get("base_revenue_usd"), MONEY)
    c = "cohort_accounts"
    day = lambda x: None if x is None else str(x)[:10]  # noqa: E731
    shown = {
        (str(r["account_id"]), r["months_since_live"]): (
            r["cohort_quarter"], r["month_status"], str(day(r["last_payment_date"])),
            None if r["net_revenue_usd"] is None else round(r["net_revenue_usd"], 2),
            None if r["base_revenue_usd"] is None else round(r["base_revenue_usd"], 2),
            r["active_months_to_date"], r["churn_type"], str(day(r["churn_date"])),
            str(day(r["live_date"])),
        )
        for r in rows(c, f)
    }  # fmt: skip
    a.eq(c, "rows", f, sorted(listed), sorted(shown))
    a.eq(c, "rows that differ", f, 0, sum(listed[k] != shown.get(k) for k in listed))
    if f:
        return
    c = "cohort_logo_retention"
    got = {(r["cohort_quarter"], r["months_since_live"]): r for r in rows(c, {})}
    a.eq(c, "cells", f, sorted(cells), sorted(got))
    for key, group in cells.items():
        r = got.get(key, {})
        at = {"cell": key}
        a.eq(c, "cohort_accounts", at, sizes[key[0]], r.get("cohort_accounts"))
        kept = sum(x[0] for x in group) / sizes[key[0]]
        a.eq(c, "logo_retention", at, kept, r.get("logo_retention"), RATIO)


def rep_accounts(lv: Lives, a: Audit, owner: str) -> None:
    """The accounts a rep owns (owner, 2026-12-02: the rep's pop-up on Team)."""
    m, t, w = lv.m, lv.m.t, lv.m.t.world
    since = add_months(month_of(t.as_of), -11)
    by_world = {v["world_id"]: v for v in lv.life.values() if not v["key"].startswith("billing:")}
    deals: dict[str, list] = defaultdict(list)
    for d in t.deals:
        deals[d["account"]].append(d)
    last_year: dict[int, float] = defaultdict(float)
    for (acc, month), r in m.revenue.items():
        if month >= since:
            last_year[acc] += r["net"]
    expected = {}
    for x in w.accounts.itertuples():
        if x.kind != "customer" or t.owner_id[int(x.owner_rep)] != owner:
            continue
        v = by_world.get(x.account_id)
        mine = deals.get(str(x.account_id), [])
        revenue = last_year[x.account_id] if v is not None else 0.0
        expected[str(x.account_id)] = (
            v is not None,
            str(v["live"]) if v and v["live"] else "None",
            v["churn_type"] if v else None,
            round(revenue, 2),
            sum(d["open"] for d in mine),
            round(sum(d["usd"] for d in mine if d["open"]), 2),
            sum(d["won"] for d in mine),
            round(sum(d["usd"] for d in mine if d["won"]), 2),
        )
    c = "rep_accounts"
    shown = {
        str(r["account_id"]): (
            r["is_customer"],
            str(r["live_date"])[:10] if r["live_date"] else "None",
            r["churn_type"],
            round(r["net_revenue_12m_usd"], 2),
            r["open_deals"],
            round(r["open_pipeline_usd"], 2),
            r["won_deals"],
            round(r["won_usd"], 2),
        )
        for r in rows(c, {"owner_id": owner})
    }
    at = {"owner_id": owner}
    a.eq(c, "accounts", at, sorted(expected), sorted(shown))
    a.eq(c, "rows that differ", at, 0, sum(expected[k] != shown.get(k) for k in expected))


def account_pages(lv: Lives, a: Audit, key: str, f: dict) -> None:
    m, t, w = lv.m, lv.m.t, lv.m.t.world
    v = lv.by_key[key]
    account = v["world_id"]
    lost = key.startswith("billing:")
    g = {**f, "account_id": key}
    here = {mm: h for (k, mm), h in lv.health.items() if k == key}

    c = "account_profile"
    r = rows(c, g)[0]
    expected = {
        "segment": v["segment"],
        "lead_source": v["lead_source"],
        "rep_name": t.reps[v["owner_id"]]["name"] if v["owner_id"] else None,
        "activation_days": v["activation"],
        "churn_type": v["churn_type"],
        "health_status": here.get(month_of(t.as_of), {}).get("health_status"),
    }
    if not lost:
        expected |= {"name": v["name"], "country": v["country"], "industry": v["industry"]}
    for name, value in expected.items():
        a.eq(c, name, g, value, r[name])
    for name, value in (
        ("won_date", v["won"]),
        ("live_date", v["live"]),
        ("contract_end_date", v["end"]),
        ("churn_date", v["churn_date"]),
    ):
        a.eq(c, name, g, value, None if r[name] is None else day_of(r[name]))

    deals = [] if lost else [d for d in t.deals if d["account"] == str(account)]
    c = "account_opportunities"
    got = {str(r["opportunity_id"]): r for r in rows(c, g)}
    a.eq(c, "ids", g, sorted(str(d["id"]) for d in deals), sorted(got))
    for d in deals:
        r = got.get(str(d["id"]), {})
        at = {**g, "deal": d["id"]}
        a.eq(c, "stage", at, d["stage"], r.get("stage"))
        a.eq(c, "amount_usd", at, d["amount"], r.get("amount_usd"), MONEY)
        a.eq(c, "is_won", at, d["won"], r.get("is_won"))
        a.eq(c, "sales_cycle_days", at, d["cycle"], r.get("sales_cycle_days"))

    first = month_of(date.fromisoformat(f["date_from"])) if f.get("date_from") else date.min
    last = date.fromisoformat(f["date_to"]) if f.get("date_to") else date.max
    c = "account_revenue"
    money = {
        (mm, p): x[p]
        for (acc, mm), x in m.revenue.items()
        if acc == account and first <= mm <= last
        for p in PARTS
    }
    shown = rows(c, g)
    got = {(day_of(r["month"]), r["component"]): r["amount_usd"] for r in shown}
    for r in shown[:1]:
        total = sum(money.values())
        a.eq(c, "period_net_revenue_usd", g, total, r.get("period_net_revenue_usd"), MONEY)
    a.eq(c, "cells", g, sorted(money), sorted(got))
    for cell, value in money.items():
        a.eq(c, "amount_usd", {**g, "cell": cell}, value, got.get(cell), MONEY)
    c = "account_volume"
    volume: dict[tuple, float] = defaultdict(float)
    for (acc, day, corridor, _), x in m.daily.items():
        if acc == account and Truth.within(day, f):
            volume[(month_of(day), corridor)] += x.get("volume", 0.0)
    shown = rows(c, g)
    got = {(day_of(r["month"]), r["corridor"]): r["volume_usd"] for r in shown}
    for r in shown[:1]:
        total = sum(volume.values())
        a.eq(c, "period_volume_usd", g, total, r.get("period_volume_usd"), MONEY)
    a.eq(c, "cells", g, sorted(volume), sorted(got))
    for cell, value in volume.items():
        a.eq(c, "volume_usd", {**g, "cell": cell}, value, got.get(cell), MONEY)
    c = "account_health"
    wanted = {mm: h for mm, h in here.items() if first <= mm <= last}
    got = {day_of(r["month"]): r for r in rows(c, g)}
    a.eq(c, "months", g, sorted(wanted), sorted(got))
    for mm, h in wanted.items():
        r = got.get(mm, {})
        at = {**g, "month": str(mm)}
        a.eq(c, "health_score", at, h["health_score"], r.get("health_score"))
        a.eq(c, "health_status", at, h["health_status"], r.get("health_status"))
        for name in ("failure_rate", "volume_trend"):
            a.eq(c, name, at, h[name], r.get(name), RATIO)
    if f:
        return

    events: list[tuple[date, str, float | None]] = []
    if not lost:
        for x in w.leads[w.leads["account_id"] == account].itertuples():
            events.append((x.created_at.date(), "lead", None))
        for d in deals:
            events.append((d["created"], "deal", d["amount"]))
            if d["closed"] and d["close"] >= d["created"]:
                events.append((d["close"], "won" if d["won"] else "lost", d["amount"]))
    if v["live"]:
        events.append((v["live"], "live", None))
    if v["activation"] is not None:
        events.append((v["won"] + timedelta(days=v["activation"]), "first_payment", None))
    for p in w.pricing[w.pricing["account_id"] == account].itertuples():
        events.append((p.effective_from, "pricing", float(p.platform_fee_usd)))
    flagged = False
    for mm in sorted(here):
        if here[mm]["is_at_risk"] and not flagged:
            events.append((mm, "risk", here[mm]["revenue_at_risk_usd"]))
        flagged = here[mm]["is_at_risk"]
    if v["churn_date"]:
        events.append((v["churn_date"], "churn", None))

    def shape(day: date, kind: str, amount: float | None):
        return (day, kind, None if amount is None else round(float(amount), 1))

    c = "account_timeline"
    expected_events = sorted((shape(*e) for e in events if e[0] <= t.as_of), key=repr)
    got_events = sorted(
        (shape(day_of(r["event_date"]), r["event_type"], r["amount_usd"]) for r in rows(c, g)),
        key=repr,
    )
    a.eq(c, "events", g, expected_events, got_events)


def health_and_accounts(t: Truth, a: Audit) -> None:
    lv = Lives(Money(t))
    owner = max(t.reps, key=lambda r: sum(1 for v in lv.life.values() if v["owner_id"] == r))
    months = [
        date(2025, 12, 1),
        date(2026, 3, 1),
        date(2026, 6, 1),
        date(2026, 9, 1),
        date(2026, 10, 1),
    ]
    for month in months:
        for who in (
            {},
            {"segment": "smb"},
            {"segment": "mid_market"},
            {"owner_id": owner},
            {"segment": "smb,mid_market"},
        ):
            risk_cards(lv, a, {**who, "date_to": str(month_end(month))})
        for who in ({}, {"segment": "smb"}, {"lead_source": "partner"}):
            retention_cards(lv, a, who, month)
    for who in (
        {},
        {"segment": "smb"},
        {"segment": "enterprise"},
        {"lead_source": "partner"},
        {"segment": "smb,enterprise"},
    ):
        cohorts(lv, a, who)
    for rep in sorted(t.reps):
        rep_accounts(lv, a, rep)
    # Accounts that exercise each case: biggest, never live, churned both ways, unmatched, at risk.
    live = [v for v in lv.life.values() if v["live"]]
    biggest = max(live, key=lambda v: sum(
        x["net"] for (acc, _), x in lv.m.revenue.items() if acc == v["world_id"]))  # fmt: skip
    picks = {biggest["key"]}
    for test in (
        lambda v: v["live"] is None,
        lambda v: v["churn_type"] == "contract",
        lambda v: v["churn_type"] == "silent",
        lambda v: v["key"].startswith("billing:"),
        lambda v: any(h["is_at_risk"] for (k, _), h in lv.health.items() if k == v["key"]),
    ):
        picks |= {v["key"] for v in sorted(
            (v for v in lv.life.values() if test(v)), key=lambda v: v["key"])[:3]}  # fmt: skip
    for key in sorted(picks):
        account_pages(lv, a, key, {})
        account_pages(lv, a, key, {"date_from": "2026-01-01", "date_to": "2026-06-30"})

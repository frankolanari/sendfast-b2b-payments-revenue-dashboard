"""Accuracy test, part two: revenue, payments, leads and deal lists, recalculated without SQL."""

from __future__ import annotations

import statistics
from collections import Counter, defaultdict
from datetime import UTC, date
from typing import Any

from accuracy import MONEY, RATIO, STAGES, Audit, Truth, day_of, matches, median, rows, share
from sendfast_gen.world import add_months, opt

PARTS = ("platform_fee", "usage_fee", "fx_margin", "true_up")


def month_of(d: date) -> date:
    return d.replace(day=1)


class Money:
    """Accounts as the warehouse knows them, with their revenue and daily payment activity."""

    def __init__(self, t: Truth):
        w = t.world
        self.t = t
        names = dict(zip(w.accounts["account_id"], w.accounts["segment"], strict=True))
        owners = dict(zip(w.accounts["account_id"], w.accounts["owner_rep"], strict=True))
        real = set(w.accounts.loc[w.accounts["kind"] == "customer", "account_id"])
        won = w.opps[w.opps["is_won"]].sort_values(["account_id", "observed_close_date", "opp_id"])
        first_source = {}
        for o in won.drop_duplicates("account_id").itertuples():
            first_source[o.account_id] = opt(o.observed_source) or "unknown"
        self.account: dict[int, dict[str, Any]] = {}
        for c in w.customers.itertuples():
            if c.account_id not in real:
                continue
            lost = bool(c.unmatchable)  # billing can't be tied to the CRM account
            self.account[c.account_id] = {
                "segment": None if lost else names[c.account_id],
                "owner_id": None if lost else t.owner_id[int(owners[c.account_id])],
                "lead_source": "unknown" if lost else first_source.get(c.account_id, "unknown"),
                "live": opt(c.live_date),
            }
        self.revenue: dict[tuple[int, date], dict[str, float]] = {}
        for r in w.revenue_monthly.itertuples():
            if r.account_id in self.account:
                parts = {p: float(getattr(r, p)) for p in PARTS}
                self.revenue[(r.account_id, r.month)] = {**parts, "net": float(r.net_revenue)}
        # (account, day, corridor, rail) -> counts
        self.daily: dict[tuple, dict[str, float]] = defaultdict(lambda: defaultdict(float))
        where = {}
        for x in w.transactions.itertuples():
            if x.account_id not in self.account:
                continue
            cell = self.daily[(x.account_id, x.txn_date, x.corridor, x.rail)]
            cell["txn"] += 1
            cell[x.status] += 1
            if x.status == "succeeded":
                cell["volume"] += float(x.usd_amount)
            where[x.transaction_id] = (x.account_id, x.corridor, x.rail)
        for d in w.disputes.itertuples():
            if d.transaction_id not in where:
                continue
            account, corridor, rail = where[d.transaction_id]
            day = d.opened_at.date() if hasattr(d.opened_at, "date") else d.opened_at
            self.daily[(account, day, corridor, rail)][d.dispute_type] += 1

    def matches(self, account: int, f: dict, keys: tuple[str, ...]) -> bool:
        return all(matches(self.account[account][k], f[k]) for k in keys if k in f)

    def revenue_rows(self, f: dict, keys: tuple[str, ...]):
        start = month_of(date.fromisoformat(f["date_from"])) if f.get("date_from") else date.min
        end = date.fromisoformat(f["date_to"]) if f.get("date_to") else date.max
        return [
            (a, m, v)
            for (a, m), v in self.revenue.items()
            if start <= m <= end and self.matches(a, f, keys)
        ]

    def activity(self, f: dict, keys: tuple[str, ...]):
        return [
            (key, v)
            for key, v in self.daily.items()
            if Truth.within(key[1], f)
            and self.matches(key[0], f, keys)
            and ("corridor" not in f or matches(key[2], f["corridor"]))
        ]


def total(cells, name: str) -> float:
    return sum(v.get(name, 0.0) for _, v in cells)


def revenue_cards(m: Money, a: Audit, f: dict) -> None:
    by_source = ("segment", "lead_source")
    mine = m.revenue_rows(f, by_source)
    net = sum(v["net"] for _, _, v in mine)
    c = "net_revenue"
    a.eq(c, "net_revenue_usd", f, net, rows(c, f)[0]["net_revenue_usd"], MONEY)

    c = "revenue_by_month"
    expected: dict[tuple, float] = defaultdict(float)
    for _, month, v in mine:
        for part in PARTS:
            expected[(month, f"{part}")] += v[part]
    got = {(day_of(r["month"]), r["component"]): r["amount_usd"] for r in rows(c, f)}
    a.eq(c, "cells", f, sorted(expected), sorted(got))
    for key, value in expected.items():
        a.eq(c, key[1], {**f, "month": str(key[0])}, value, got.get(key), MONEY)

    # Take rate works in whole months on both sides, as revenue is monthly.
    first = month_of(date.fromisoformat(f["date_from"])) if f.get("date_from") else date.min
    last_day = date.fromisoformat(f["date_to"]) if f.get("date_to") else date.max
    undated = {k: v for k, v in f.items() if not k.startswith("date_")}
    in_months = [
        cell for cell in m.activity(undated, by_source) if first <= month_of(cell[0][1]) <= last_day
    ]
    volume_for_rate = total(in_months, "volume")
    c = "take_rate"
    a.eq(c, "take_rate", f, share(net, volume_for_rate) if mine else None,
         rows(c, f)[0]["take_rate"], 1e-9)  # fmt: skip
    c = "total_payment_volume"
    volume = total(m.activity(f, by_source), "volume")
    a.eq(c, "total_payment_volume_usd", f, volume, rows(c, f)[0]["total_payment_volume_usd"], MONEY)

    c = "platform_mrr"
    last = month_of(date.fromisoformat(f.get("date_to", "2026-10-31")))
    fee = sum(
        v["platform_fee"]
        for (acc, month), v in m.revenue.items()
        if month == last and m.matches(acc, f, by_source)
    )
    a.eq(c, "platform_mrr_usd", f, fee, rows(c, f)[0]["platform_mrr_usd"], MONEY)

    owned = ("segment", "owner_id")
    per: dict[int, float] = defaultdict(float)
    for acc, _, v in m.revenue_rows(f, owned):
        per[acc] += v["net"]
    ranked = sorted(per.values(), reverse=True)
    c = "top10_concentration"
    a.eq(c, "top10_share", f, share(sum(ranked[:10]), sum(ranked)),
         rows(c, f)[0]["top10_share"], RATIO)  # fmt: skip
    c = "top_accounts"
    got_rows = rows(c, f)
    a.eq(c, "rows", f, min(10, len(ranked)), len(got_rows))
    for position, (value, r) in enumerate(zip(ranked[:10], got_rows, strict=False)):
        at = {**f, "position": position + 1}
        a.eq(c, "net_revenue_usd", at, value, r["net_revenue_usd"], MONEY)
        a.eq(c, "share_of_net_revenue", at, share(value, sum(ranked)),
             r["share_of_net_revenue"], RATIO)  # fmt: skip


def bridge(m: Money, f: dict) -> dict[tuple[date, str], list[float]]:
    """(month, category) -> [amount, account moves], by the bridge's written rules."""
    window = m.t.world.start
    months = [window]
    while add_months(months[-1], 1) <= m.t.as_of:
        months.append(add_months(months[-1], 1))
    first: dict[int, date] = {}
    for account, month in m.revenue:
        first[account] = min(month, first.get(account, month))
    out: dict[tuple[date, str], list[float]] = defaultdict(lambda: [0.0, 0])
    for account, start in first.items():
        if not m.matches(account, f, ("segment", "lead_source")):
            continue
        previous = earlier = 0.0
        for month in [x for x in months if x >= start]:
            # The marts keep fractions of a cent and every change stays in the amounts, but
            # only a change of a cent or more counts as an account move. Nine places removes
            # float noise only.
            now = round(m.revenue.get((account, month), {}).get("net", 0.0), 9)
            category = None
            if previous == 0 and now > 0:
                category = "new" if earlier == 0 else "reactivation"
            elif previous > 0 and now == 0:
                category = "churn"
            elif previous > 0 and now != previous:
                category = "expansion" if now > previous else "contraction"
            if category and month > window:
                cell = out[(month, category)]
                cell[0] += now - previous
                cell[1] += round(abs(now - previous), 9) >= 0.01
            previous = now
            earlier += now
    return out


def bridge_cards(m: Money, a: Audit, f: dict) -> None:
    moves = bridge(m, f)
    start = month_of(date.fromisoformat(f.get("date_from", "2025-11-01")))
    end = date.fromisoformat(f.get("date_to", "2026-10-31"))
    c = "revenue_bridge"
    lower = start if f.get("date_from") else date.min
    upper = end if f.get("date_to") else date.max
    expected = {k: v for k, v in moves.items() if lower <= k[0] <= upper}
    got = {(day_of(r["month"]), r["category"]): r["amount_usd"] for r in rows(c, f)}
    a.eq(c, "cells", f, sorted(expected), sorted(got))
    for key, value in expected.items():
        a.eq(c, key[1], {**f, "month": str(key[0])}, value[0], got.get(key), MONEY)

    c = "revenue_bridge_period"

    def month_total(month: date) -> float:
        return sum(
            v["net"]
            for (acc, mm), v in m.revenue.items()
            if mm == month and m.matches(acc, f, ("segment", "lead_source"))
        )  # fmt: skip

    got = {r["step"]: r for r in rows(c, f)}
    a.eq(c, "start", f, month_total(add_months(start, -1)), got["start"]["amount_usd"], MONEY)
    a.eq(c, "end", f, month_total(month_of(end)), got["end"]["amount_usd"], MONEY)
    summed: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
    for (month, category), (amount, n) in moves.items():
        if start <= month <= end:
            summed[category][0] += amount
            summed[category][1] += n
    a.eq(c, "steps", f, sorted(summed), sorted(k for k in got if k not in ("start", "end")))
    for category, (amount, n) in summed.items():
        r = got.get(category, {})
        a.eq(c, category, f, amount, r.get("amount_usd"), MONEY)
        a.eq(c, "account_moves", {**f, "step": category}, n, r.get("account_moves"))


def first_year(m: Money, a: Audit, f: dict) -> None:
    window, latest = m.t.world.start, add_months(month_of(m.t.as_of), -11)
    per: dict[str, list[float]] = defaultdict(list)
    for account, info in m.account.items():
        live = info["live"]
        if live is None or not window <= live < latest:
            continue
        if not m.matches(account, f, ("segment", "lead_source")):
            continue
        first = month_of(live)
        per[info["lead_source"]].append(
            sum(
                m.revenue.get((account, add_months(first, k)), {}).get("net", 0.0)
                for k in range(12)
            )
        )
    c = "revenue_first_12m_by_source"
    got = {r["lead_source"]: r for r in rows(c, f)}
    a.eq(c, "sources", f, sorted(per), sorted(got))
    for source, values in per.items():
        r = got.get(source, {})
        at = {**f, "source": source}
        a.eq(c, "accounts", at, len(values), r.get("accounts"))
        a.eq(c, "median_usd", at, median(values), r.get("median_net_revenue_first_12m_usd"), MONEY)


def payment_cards(m: Money, a: Audit, f: dict) -> None:
    cells = m.activity(f, ("segment", "owner_id"))
    failure = lambda group: share(total(group, "failed"), total(group, "txn"))  # noqa: E731
    disputed = lambda group: share(  # noqa: E731
        total(group, "dispute") + total(group, "return"), total(group, "succeeded")
    )
    c = "failure_rate"
    a.eq(c, "failure_rate", f, failure(cells), rows(c, f)[0]["failure_rate"], RATIO)
    c = "dispute_return_rate"
    a.eq(c, c, f, disputed(cells), rows(c, f)[0][c], RATIO)

    def grouped(key):
        groups: dict[Any, list] = defaultdict(list)
        for cell in cells:
            groups[key(cell[0])].append(cell)
        return groups

    c = "failure_rate_by_corridor"
    groups = grouped(lambda k: (month_of(k[1]), k[2]))
    got = {(day_of(r["month"]), r["corridor"]): r for r in rows(c, f)}
    # The card returns at most 2000 rows; compare what both hold.
    a.eq(c, "cells", f, sorted(groups)[:2000], sorted(got))
    for key, group in groups.items():
        r = got.get(key)
        if r is None:
            continue
        at = {**f, "cell": str(key)}
        a.eq(c, "transactions", at, total(group, "txn"), r["transactions"])
        a.eq(c, "failed", at, total(group, "failed"), r["failed"])
        a.eq(c, "failure_rate", at, failure(group), r["failure_rate"], RATIO)

    for c, key in (
        ("corridor_rail_failures", lambda k: (k[2], k[3])),
        ("volume_by_corridor", lambda k: (k[2],)),
    ):
        groups = grouped(key)
        got = {
            ((r["corridor"], r["rail"]) if "rail" in r else (r["corridor"],)): r for r in rows(c, f)
        }
        a.eq(c, "groups", f, sorted(groups), sorted(got))
        for k, group in groups.items():
            r = got.get(k, {})
            at = {**f, "group": k}
            a.eq(c, "transactions", at, total(group, "txn"), r.get("transactions"))
            a.eq(c, "failure_rate", at, failure(group), r.get("failure_rate"), RATIO)
            if "volume_usd" in r:
                a.eq(c, "volume_usd", at, total(group, "volume"), r["volume_usd"], MONEY)

    c = "dispute_rate_by_month"
    groups = grouped(lambda k: month_of(k[1]))
    got = {day_of(r["month"]): r for r in rows(c, f)}
    a.eq(c, "months", f, sorted(groups), sorted(got))
    for k, group in groups.items():
        r = got.get(k, {})
        at = {**f, "month": str(k)}
        a.eq(c, "disputes", at, total(group, "dispute"), r.get("disputes"))
        a.eq(c, "returns", at, total(group, "return"), r.get("returns"))
        a.eq(c, "succeeded", at, total(group, "succeeded"), r.get("succeeded"))
        a.eq(c, "dispute_return_rate", at, disputed(group), r.get("dispute_return_rate"), RATIO)


# ── Leads, stage times and the deal list ─────────────────────────────────
class Leads:
    def __init__(self, t: Truth):
        w = t.world
        excluded = set(w.accounts.loc[w.accounts["kind"] != "customer", "account_id"])
        info = w.accounts.set_index("account_id")
        by_id = {d["id"]: d for d in t.deals}
        lead_deal = {o.lead_id: by_id[o.opp_id] for o in w.opps.itertuples() if o.opp_id in by_id}
        self.rows = []
        for x in w.leads.itertuples():
            if x.account_id in excluded:
                continue
            deal = lead_deal.get(x.lead_id)
            converted = opt(x.converted_at) is not None
            owner = (
                deal["owner_id"] if deal else t.owner_id[int(info.at[x.account_id, "owner_rep"])]
            )
            self.rows.append(
                {
                    "account": str(x.account_id),
                    "segment": info.at[x.account_id, "segment"],
                    "lead_source": opt(x.observed_source) or "unknown",
                    "account_owner": t.owner_id[int(info.at[x.account_id, "owner_rep"])],
                    "owner_id": owner,
                    "created": x.created_at.date(),
                    "converted": converted,
                    # Days from the lead to its deal: its time in the lead step.
                    "lead_days": (x.converted_at.date() - x.created_at.date()).days
                    if converted
                    else None,
                    "deal": deal,
                }
            )
        self.stays: list[tuple[str, date, float, dict]] = []
        history = w.stage_history.sort_values(["opp_id", "entered_at"])
        # (deal, stage) -> the UTC day it last entered that stage.
        self.entered = {
            (e.opp_id, e.stage): e.entered_at.astimezone(UTC).date() for e in history.itertuples()
        }
        previous = None
        for e in history.itertuples():
            if previous is not None and previous.opp_id == e.opp_id and e.opp_id in by_id:
                # The CRM exports whole seconds.
                times = (e.entered_at, previous.entered_at)
                later, earlier = (x.replace(microsecond=0) for x in times)
                stayed = (later - earlier).total_seconds() / 86400
                entered = previous.entered_at.astimezone(UTC).date()
                self.stays.append((previous.stage, entered, stayed, by_id[e.opp_id]))
            previous = e


def lead_cards(t: Truth, leads: Leads, a: Audit, f: dict) -> None:
    def chosen(owner_key: str, keys=("segment", "lead_source", "owner_id")):
        return [
            x
            for x in leads.rows
            if Truth.within(x["created"], f)
            and all(matches(x[owner_key if k == "owner_id" else k], f[k]) for k in keys if k in f)
        ]

    funnel_leads = chosen("account_owner")
    c = "lead_conversion"
    got = rows(c, f)[0]
    a.eq(c, "leads", f, len(funnel_leads), got["leads"])
    rate = share(sum(x["converted"] for x in funnel_leads), len(funnel_leads))
    a.eq(c, "conversion_rate", f, rate, got["conversion_rate"], RATIO)

    c = "lead_conversion_by_source"
    per: dict[str, list] = defaultdict(list)
    for x in chosen("account_owner", ("lead_source",)):
        per[x["lead_source"]].append(x["converted"])
    got_rows = {r["lead_source"]: r for r in rows(c, f)}
    a.eq(c, "sources", f, sorted(per), sorted(got_rows))
    for source, flags in per.items():
        r = got_rows.get(source, {})
        at = {**f, "source": source}
        a.eq(c, "leads", at, len(flags), r.get("leads"))
        a.eq(c, "converted_leads", at, sum(flags), r.get("converted_leads"))
        a.eq(c, "conversion_rate", at, sum(flags) / len(flags), r.get("conversion_rate"), RATIO)

    c = "lead_funnel"
    journeys = chosen("owner_id")
    got_rows = {r["stage"]: r for r in rows(c, f)}
    for rank, stage in enumerate(("lead", *STAGES, "won")):
        reached = [x for x in journeys if (x["deal"]["furthest"] if x["deal"] else 0) >= rank]
        here = [x for x in reached if (x["deal"]["furthest"] if x["deal"] else 0) == rank]
        lost = [
            x["deal"] for x in here if x["deal"] and x["deal"]["closed"] and not x["deal"]["won"]
        ]
        open_ = [x["deal"] for x in here if x["deal"] and x["deal"]["open"]]
        r = got_rows.get(stage, {})
        at = {**f, "stage": stage}
        a.eq(c, "reached", at, len(reached), r.get("reached"))
        a.eq(c, "lost_here", at, len(lost), r.get("lost_here"))
        a.eq(c, "open_here", at, len(open_), r.get("open_here"))
        a.eq(c, "lost_here_usd", at, sum(d["usd"] for d in lost), r.get("lost_here_usd"), MONEY)
        a.eq(c, "open_here_usd", at, sum(d["usd"] for d in open_), r.get("open_here_usd"), MONEY)
        value = sum(x["deal"]["usd"] for x in reached if x["deal"])
        a.eq(c, "value_usd", at, value, r.get("value_usd"), MONEY)
        unpaid = [x["deal"] for x in reached if stage == "won" and not x["deal"]["first_payment"]]
        a.eq(c, "unpaid_here", at, len(unpaid), r.get("unpaid_here"))
        unpaid_usd = sum(d["usd"] for d in unpaid)
        a.eq(c, "unpaid_here_usd", at, unpaid_usd, r.get("unpaid_here_usd"), MONEY)
    # The step after won: the account has paid since (owner, 2026-12-01).
    paying = [x["deal"] for x in journeys if x["deal"] and x["deal"]["first_payment"]]
    r = got_rows.get("activated", {})
    at = {**f, "stage": "activated"}
    a.eq(c, "reached", at, len(paying), r.get("reached"))
    a.eq(c, "value_usd", at, sum(d["usd"] for d in paying), r.get("value_usd"), MONEY)
    # Time in each step, for these leads: lead to deal, every completed stay, won to payment.
    mine = {x["deal"]["id"] for x in journeys if x["deal"]}
    times: dict[str, list[float]] = defaultdict(list)
    times["lead"] = [x["lead_days"] for x in journeys if x["lead_days"] is not None]
    for step, _, stayed, deal in leads.stays:
        if step in STAGES and deal["id"] in mine:
            times[step].append(stayed)
    times["activated"] = [(d["first_payment"] - d["close"]).days for d in paying]
    for step in ("lead", *STAGES, "won", "activated"):
        r = got_rows.get(step, {})
        at = {**f, "stage": step}
        values = times.get(step, [])
        a.eq(c, "timed", at, len(values), r.get("timed"))
        mid = statistics.median(values) if values else None
        a.eq(c, "median_days", at, mid, r.get("median_days"), 1e-5)

    # The drill-down behind the funnel: every lead, how far it got and when it entered each stage.
    c = "funnel_deals"
    steps = (*STAGES, "won")

    def shape(owner, account, created, rank, amount, entered) -> tuple:
        money = None if amount is None else round(float(amount), 2)
        return (str(account), str(created), int(rank), owner, money, *entered)

    expected = []
    for x in journeys:
        deal = x["deal"]
        days = tuple(
            str(leads.entered[(deal["id"], s)]) if deal and (deal["id"], s) in leads.entered
            else "None"
            for s in steps
        ) + (str(deal["first_payment"]) if deal else "None",)  # fmt: skip
        expected.append(
            shape(
                t.reps[x["owner_id"]]["name"],
                x["account"],
                x["created"],
                deal["furthest"] if deal else 0,
                deal["amount"] if deal else None,
                days,
            )
        )
    got_list = [
        shape(
            r["rep_name"],
            r["account_id"],
            str(r["created_date"])[:10],
            r["stage_reached"],
            r["amount_usd"],
            tuple(str(r[f"{s}_date"])[:10] for s in (*steps, "first_payment")),
        )
        for r in rows(c, f)
    ]
    a.eq(c, "leads", f, len(expected), len(got_list))
    differing = Counter(expected) - Counter(got_list)
    a.eq(c, "rows that differ", f, 0, sum(differing.values()))

    # The drill-down behind Source performance: every deal created in the period.
    c = "source_deals"
    wanted = []
    for d in t.select(f):
        if not Truth.within(d["created"], f):
            continue
        outcome = "won" if d["won"] else "lost" if d["closed"] else "open"
        entered = leads.entered.get((d["id"], d["stage"]))
        wanted.append(
            (
                str(d["id"]), t.reps[d["owner_id"]]["name"], d["account"], d["segment"],
                d["lead_source"], d["team"], d["industry"], d["stage"], outcome,
                None if d["amount"] is None else round(d["amount"], 2), str(entered),
                str(d["first_payment"]),
            )
        )  # fmt: skip
    shown = [
        (
            str(r["opportunity_id"]), r["owner_name"], str(r["account_id"]), r["segment"],
            r["lead_source"], r["rep_team"] or "unknown", r["industry"] or "unknown",
            r["stage"], r["outcome"],
            None if r["amount_usd"] is None else round(r["amount_usd"], 2),
            str(r["entered_date"])[:10],
            str(r["first_payment_date"])[:10],
        )
        for r in rows(c, f)
    ]  # fmt: skip
    a.eq(c, "deals", f, len(wanted), len(shown))
    a.eq(c, "rows that differ", f, 0, sum((Counter(wanted) - Counter(shown)).values()))

    c = "days_in_stage"
    keys = [k for k in ("segment", "lead_source", "owner_id") if k in f]
    per = defaultdict(list)
    for stage, entered, stayed, deal in leads.stays:
        if (
            stage in STAGES
            and Truth.within(entered, f)
            and all(matches(deal[k], f[k]) for k in keys)
        ):
            per[stage].append(stayed)
    got_rows = {r["stage"]: r for r in rows(c, f)}
    a.eq(c, "stages", f, sorted(per), sorted(got_rows))
    for stage, values in per.items():
        r = got_rows.get(stage, {})
        at = {**f, "stage": stage}
        a.eq(c, "stage_entries", at, len(values), r.get("stage_entries"))
        a.eq(c, "median_days", at, statistics.median(values), r.get("median_days_in_stage"), 1e-5)

    c = "deals_list"
    listed = [d for d in t.select(f) if Truth.within(d["created"], f)]
    listed.sort(key=lambda d: (d["amount"] is None, -(d["amount"] or 0), str(d["id"])))
    got_list = rows(c, f)
    a.eq(c, "ids", f, [str(d["id"]) for d in listed[:100]],
         [str(r["opportunity_id"]) for r in got_list])  # fmt: skip
    by_id = {str(d["id"]): d for d in listed}
    for r in got_list:
        d = by_id.get(str(r["opportunity_id"]))
        if d is None:
            continue
        at = {**f, "deal": d["id"]}
        a.eq(c, "amount_usd", at, d["amount"], r["amount_usd"], MONEY)
        a.eq(c, "stage", at, d["stage"], r["stage"])
        a.eq(c, "close_date", at, d["close"], day_of(r["close_date"]))
        a.eq(c, "is_past_due", at, d["past"], r["is_past_due"])


def revenue_and_payments(t: Truth, a: Audit, periods: list[dict[str, str]]) -> None:
    m, leads = Money(t), Leads(t)
    owner = max(
        t.reps,
        key=lambda r: sum(1 for v in m.account.values() if v["owner_id"] == r),
    )
    money_filters = [
        {},
        {"segment": "smb"},
        {"segment": "enterprise"},
        {"lead_source": "partner"},
        {"lead_source": "unknown"},
        {"segment": "smb,enterprise"},
    ]
    payment_filters = [
        {},
        {"segment": "mid_market"},
        {"owner_id": owner},
        {"corridor": "USD-NGN"},
        {"corridor": "USD-NGN,GBP-KES"},
    ]
    deal_filters = [
        {},
        {"segment": "smb"},
        {"lead_source": "partner"},
        {"owner_id": owner},
        {"lead_source": "partner,paid"},
    ]
    for period in periods:
        for who in [*money_filters, {"owner_id": owner}]:
            f = {**period, **who}
            revenue_cards(m, a, f)
            if "owner_id" not in who:  # the bridge has no rep filter
                bridge_cards(m, a, f)
        for who in payment_filters:
            payment_cards(m, a, {**period, **who})
        for who in deal_filters:
            lead_cards(t, leads, a, {**period, **who})
    for who in money_filters:
        first_year(m, a, who)

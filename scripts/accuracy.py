"""Accuracy test: the figures the dashboard returns, recalculated without any SQL.

    make accuracy         # dbt tests, golden checks, reconciliation, then this script
    uv run python scripts/dashboard_checks.py serve -- \
        uv run python scripts/accuracy.py --scale 1.0

The expected values come from the generator's own data, in plain Python over the written
definitions (metrics/metrics.yml and the Stage 7B proposal). The actual values come from the
dashboard server, as the browser gets them. Many periods and filters are tried. Output is
aggregates only (rule 8): card, figure, filters, expected, actual.

It also lists every dashboard card and says which checks cover it, so an unchecked figure is
visible and not assumed correct.
"""

from __future__ import annotations

import argparse
import bisect
import os
import statistics
import sys
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import card_content as mc
import yaml
from golden_check import connect, dashboard_url, query_card

sys.path.insert(0, str(mc.ROOT / "generator" / "src"))

from sendfast_gen.__main__ import load_config  # noqa: E402
from sendfast_gen.answer_key_sales import Deals, movement, quarter_forecast  # noqa: E402
from sendfast_gen.world import add_months, build_world, opt, round_target  # noqa: E402

MONEY = 0.02  # a cent of rounding on either side
RATIO = 1e-6
STAGES = ("discovery", "qualified", "proposal", "negotiation")
RANK = {"discovery": 1, "qualified": 2, "proposal": 3, "negotiation": 4, "won": 5}
AGES = ((30, "0-30 days"), (60, "31-60 days"), (90, "61-90 days"))


def first_on_or_after(days: list[date], day: date) -> date | None:
    """The first of the sorted days that is on or after `day`."""
    i = bisect.bisect_left(days, day)
    return days[i] if i < len(days) else None


def share(part: float, whole: float | None) -> float | None:
    return part / whole if whole else None


def median(values: list[float]) -> float | None:
    return statistics.median(values) if values else None


# ── The truth, in plain Python ───────────────────────────────────────────
class Truth:
    def __init__(self, scale: float, edits: list[tuple]):
        w = build_world(load_config(scale))
        self.world = w
        self.as_of: date = w.as_of
        self.cfg = w.cfg
        real = set(w.accounts.loc[w.accounts["kind"] == "customer", "account_id"].astype(int))
        segment = dict(zip(w.accounts["account_id"], w.accounts["segment"], strict=True))
        opps = w.opps[w.opps["account_id"].isin(real)].copy()
        opps["created_date"] = [d.date() for d in opps["created_at"]]
        self.history = Deals(w, opps)
        prob = self.history.probability(self.as_of + timedelta(days=1))
        self.rates = prob  # stage -> (deals closed after reaching it, of those won)
        self.prob = {s: (share(won, closed) or 0.0) for s, (closed, won) in prob.items()}
        industry = dict(zip(w.accounts["account_id"], w.accounts["industry"], strict=True))
        furthest: dict[int, int] = defaultdict(int)
        for e in w.stage_history.itertuples():
            furthest[e.opp_id] = max(furthest[e.opp_id], RANK.get(e.stage, 0))
        # The days each account made a succeeded payment the warehouse can tie to it: billing
        # that can't be matched to the CRM account is left out, as the warehouse must.
        lost = set(w.customers.loc[w.customers["unmatchable"].astype(bool), "account_id"])
        paid = w.transactions[
            (w.transactions["status"] == "succeeded") & ~w.transactions["account_id"].isin(lost)
        ]
        pay_days = {a: sorted(set(days)) for a, days in paid.groupby("account_id")["txn_date"]}
        changes = w.deal_history[w.deal_history["field"] == "close_date"]
        moves = changes.groupby("opp_id").size() - 1
        ids = {int(r.rep_id): str(70_000_000 + int(r.rep_id)) for r in w.reps.itertuples()}
        self.owner_id = ids
        self.reps = {
            ids[int(r.rep_id)]: {
                "name": f"{r.first_name} {r.last_name}",
                "team": r.team,
                "active": not r.archived,
            }
            for r in w.reps.itertuples()
        }
        self.deals: list[dict[str, Any]] = []
        for o in opps.itertuples():
            close = o.observed_close_date
            amount = None if opt(o.amount_usd) is None else float(o.amount_usd)
            is_open = not o.is_closed
            past = is_open and close < self.as_of
            due = is_open and not past
            source = opt(o.observed_source) or "unknown"
            self.deals.append(
                {
                    "id": int(o.opp_id),
                    "account": str(o.account_id),
                    "owner_id": ids[int(o.owner_rep)],
                    "segment": segment[o.account_id],
                    "industry": opt(industry[o.account_id]) or "unknown",
                    "rep": self.reps[ids[int(o.owner_rep)]]["name"],
                    "team": self.reps[ids[int(o.owner_rep)]]["team"],
                    "furthest": furthest[o.opp_id],
                    "age": (self.as_of - o.created_date).days,
                    "lead_source": source,
                    "stage": o.stage,
                    "created": o.created_date,
                    "close": close,
                    "amount": amount,
                    "usd": amount or 0.0,
                    "won": bool(o.is_won),
                    "closed": bool(o.is_closed),
                    "open": is_open,
                    "past": past,
                    "due": due,
                    "weighted": (amount or 0.0) * self.prob.get(o.stage, 0.0) if due else 0.0,
                    "cycle": (close - o.created_date).days
                    if o.is_closed and close >= o.created_date
                    else None,
                    "moves": int(moves.get(o.opp_id, 0)),
                    "clean": amount is not None and source != "unknown" and not past,
                    # Transacting (owner, 2026-12-01): the first payment on or after the win.
                    "first_payment": first_on_or_after(pay_days.get(o.account_id, []), close)
                    if o.is_won
                    else None,
                }
            )
        self.targets = self._targets(w, edits)
        # Won deals: close date and won value (the quarter-end forecast's inputs).
        self.wins = {d["id"]: d["close"] for d in self.deals if d["won"]}
        self.won_value = {d["id"]: d["usd"] for d in self.deals}
        self.memo: dict = {}  # each quarter's parts at a point, shared by every check

    def _targets(self, w, edits: list[tuple]) -> dict[tuple[str, date], tuple[float, Any]]:
        """(owner, quarter) -> (target in force, seeded target), dashboard edits applied."""
        seeded = {
            (self.owner_id[int(t.rep_id)], t.quarter_start): float(t.target_usd)
            for t in w.targets.itertuples()
        }
        growth = self.cfg["targets"]["growth"]

        def in_force(scope: str, subject: str, quarter: date):
            made = [e for e in edits if e[0] == scope and e[1] == subject and e[2] <= quarter]
            return max(made, key=lambda e: e[2]) if made else None

        out: dict[tuple[str, date], tuple[float, Any]] = {}
        for q in sorted({q for _, q in seeded}):
            teams: dict[str, list[str]] = defaultdict(list)
            for r, rep in self.reps.items():
                if rep["active"] or (r, q) in seeded:
                    teams[rep["team"]].append(r)
            since = add_months(q, -12)
            for team, members in teams.items():
                won = sum(
                    d["usd"]
                    for d in self.deals
                    if d["won"] and d["owner_id"] in members and since <= d["close"] < q
                )
                average = won / (4 * len(members))
                default = round_target(self.cfg, average * (1 + growth))
                team_edit = in_force("team", team, q)
                baseline = default
                if team_edit is not None:
                    amount, rate = team_edit[3], team_edit[4]
                    baseline = (
                        float(amount)
                        if amount is not None
                        else round_target(self.cfg, average * (1 + float(rate)))
                    )
                for r in members:
                    own = seeded.get((r, q))
                    rep_edit = in_force("rep", r, q)
                    if own is None and team_edit is None and rep_edit is None:
                        continue
                    if rep_edit is not None:
                        adjustment = float(rep_edit[5])
                    else:
                        adjustment = 0.0 if own is None else own - default
                    out[(r, q)] = (max(baseline + adjustment, 0.0), own)
        return out

    # ── Selections ──
    def select(self, f: dict[str, str]) -> list[dict[str, Any]]:
        keys = [k for k in ("segment", "lead_source", "owner_id") if k in f]
        return [d for d in self.deals if all(d[k] == f[k] for k in keys)]

    @staticmethod
    def within(d: date, f: dict[str, str]) -> bool:
        return (not f.get("date_from") or d >= date.fromisoformat(f["date_from"])) and (
            not f.get("date_to") or d <= date.fromisoformat(f["date_to"])
        )

    def due_in(self, f: dict[str, str]) -> list[dict[str, Any]]:
        return [d for d in self.select(f) if self.within(d["close"], f)]

    def daily_targets(self, f: dict[str, str], owner: str | None = None) -> dict[date, float]:
        """Day -> target of the selected reps; empty under a segment or lead source filter."""
        if "segment" in f or "lead_source" in f:
            return {}
        owner = owner or f.get("owner_id")
        days: dict[date, float] = defaultdict(float)
        for (r, q), (target, _) in self.targets.items():
            if owner and r != owner:
                continue
            day = q
            while day < add_months(q, 3):
                if self.within(day, f):
                    month = date(day.year, day.month, 1)
                    length = (add_months(month, 1) - month).days
                    days[day] += target / (3 * length)
                day += timedelta(days=1)
        return days

    def target(self, f: dict[str, str], owner: str | None = None) -> float | None:
        days = self.daily_targets(f, owner)
        # Ratios divide by the unrounded target; nine places removes float noise only.
        return round(sum(days.values()), 9) if days else None

    def window(self, f: dict[str, str], basis: str | None) -> tuple[date, date]:
        last = self.as_of
        if f.get("date_to"):
            last = min(last, date.fromisoformat(f["date_to"]))
        if basis:
            return last - timedelta(days=int(basis) - 1), last
        if f.get("date_from"):
            return date.fromisoformat(f["date_from"]), last
        return min(d["close"] for d in self.deals), last


# ── Comparing ────────────────────────────────────────────────────────────
class Audit:
    def __init__(self) -> None:
        self.checked: dict[str, int] = defaultdict(int)
        self.failures: list[tuple[str, str]] = []

    def eq(self, card: str, figure: str, f: dict, expected: Any, actual: Any, tol: float = 0.0):
        self.checked[card] += 1
        if expected is None or actual is None:
            ok = expected is None and actual is None
        elif isinstance(expected, (int, float)) and not isinstance(expected, bool):
            ok = abs(float(actual) - float(expected)) <= tol + 1e-9
        else:
            ok = actual == expected
        if not ok:
            detail = f"{f}: expected {expected}, dashboard {actual}"
            self.failures.append((f"{card}.{figure}", detail))


def rows(slug: str, params: dict[str, str]) -> list[dict[str, Any]]:
    """A card's rows from the dashboard server, given only the parameters it accepts."""
    path = mc.QUERY_DIR / "cards" / f"{slug}.sql"
    accepted = mc.parse_card(path.read_text(encoding="utf-8"), path.name).params
    out = query_card(dashboard_url(), slug, {k: v for k, v in params.items() if k in accepted})
    names = [c["name"] for c in out["columns"]]
    return [dict(zip(names, r, strict=True)) for r in out["rows"]]


def day_of(v: Any) -> date:
    return date.fromisoformat(str(v)[:10])


# ── One check per card ───────────────────────────────────────────────────
def needed_coverage(t: Truth, a: Audit, f: dict) -> None:
    """Coverage needed is 1 / win rate on deals closed in the 12 months to the as-of date."""
    since = date(t.as_of.year - 1, t.as_of.month, t.as_of.day)
    shut = [d for d in t.select(f) if d["closed"] and since < d["close"] <= t.as_of]
    rate = share(sum(d["won"] for d in shut), len(shut))
    got = rows("sales_headline", f)[0]
    c = "sales_headline"
    a.eq(c, "closed_12m", f, len(shut), got.get("closed_12m"))
    a.eq(c, "win_rate_12m", f, rate, got.get("win_rate_12m"), RATIO)
    needed = 1 / rate if rate else None
    a.eq(c, "coverage_needed", f, needed, got.get("coverage_needed"), RATIO)


def stage_rate_deals(t: Truth, a: Audit) -> None:
    """The closed deals behind each stage's chance of winning, listed one by one."""
    history, before = t.history, t.as_of + timedelta(days=1)
    since = date(before.year - 1, before.month, before.day)
    deals = {d["id"]: d for d in t.deals}
    expected: dict[tuple[str, str], tuple] = {}
    for i in history.rows:
        now = history.state(i, before)
        if i not in deals or now is None or not now.closed or now.stage_date < since:
            continue
        for day, stage in history.stages[i]:
            if day < before and stage in STAGES:
                d = deals[i]
                expected[(stage, str(i))] = (
                    "won" if now.stage == "won" else "lost",
                    d["account"], t.reps[d["owner_id"]]["name"], d["amount"], str(d["close"]),
                )  # fmt: skip
    c = "stage_rate_deals"
    got = {(r["stage"], str(r["opportunity_id"])): r for r in rows(c, {})}
    a.eq(c, "deals", {}, sorted(expected), sorted(got))
    for key, (outcome, account, owner, amount, close) in expected.items():
        r = got.get(key)
        if r is None:
            continue
        at = {"deal": key}
        a.eq(c, "outcome", at, outcome, r["outcome"])
        a.eq(c, "account_id", at, account, str(r["account_id"]))
        a.eq(c, "owner_name", at, owner, r["owner_name"])
        a.eq(c, "amount_usd", at, amount, r["amount_usd"], MONEY)
        a.eq(c, "close_date", at, close, str(r["close_date"])[:10])
    # The list and the rate it explains agree.
    for stage, (closed, wins) in t.rates.items():
        own = [v for (s, _), v in expected.items() if s == stage]
        a.eq(c, f"{stage}.closed", {}, closed, len(own))
        a.eq(c, f"{stage}.won", {}, wins, sum(v[0] == "won" for v in own))


def quarter_end(t: Truth, a: Audit, who: dict, memo: dict) -> None:
    """The quarter-end forecast card and the lists behind it, part by part and deal by deal."""
    first = date(t.as_of.year, 3 * ((t.as_of.month - 1) // 3) + 1, 1)
    days_in = (t.as_of + timedelta(days=1) - first).days
    allowed = {d["id"] for d in t.select(who)}
    fair = quarter_forecast(t.history, t.wins, t.won_value, first, days_in, allowed, memo)
    assert fair is not None
    n = fair["quarters"]
    rates = {s: (share(won, due) or 0.0) for s, (due, won) in fair["rates"].items()}
    # (part, deal) -> (amount, rate, basis quarter)
    expected: dict[tuple[str, int], tuple[float, float, str | None]] = {}
    for i in fair["parts"].won:
        expected[("won", i)] = (t.won_value[i], 1.0, None)
    for i, s in fair["parts"].due:
        expected[(s.stage, i)] = (s.amount, rates[s.stage], None)
    for q in fair["basis"]:
        for i in memo[(q, days_in)].outside:
            if i in allowed:
                expected[("new_business", i)] = (t.won_value[i], 1 / n, str(q))
    last = add_months(first, 3) - timedelta(days=1)
    weighted = sum(
        d["usd"] if d["won"] else d["weighted"]
        for d in t.select(who)
        if first <= d["close"] <= last and (d["won"] or d["due"])
    )
    c = "quarter_forecast"
    got = {r["part"]: r for r in rows(c, who)}
    parts = ["discovery", "negotiation", "new_business", "proposal", "qualified", "won"]
    a.eq(c, "parts", who, parts, sorted(got))
    for part, r in got.items():
        at = {**who, "part": part}
        mine = [v for (p, _), v in expected.items() if p == part]
        a.eq(c, "deals", at, len(mine), r["deals"])
        a.eq(c, "amount_usd", at, sum(v[0] for v in mine), r["amount_usd"], MONEY)
        a.eq(c, "value_usd", at, sum(v[0] * v[1] for v in mine), r["value_usd"], MONEY)
        rate = 1.0 if part == "won" else 1 / n if part == "new_business" else rates[part]
        a.eq(c, "rate", at, rate, r["rate"], RATIO)
        due, won = fair["rates"].get(part, (None, None))
        a.eq(c, "rate_due_deals", at, due, r["rate_due_deals"])
        a.eq(c, "rate_won_deals", at, won, r["rate_won_deals"])
        a.eq(c, "forecast_usd", at, fair["value"], r["forecast_usd"], MONEY)
        a.eq(c, "quarters_used", at, n, r["quarters_used"])
        a.eq(c, "first_basis", at, str(min(fair["basis"])), day_iso(r["first_basis_quarter_start"]))
        a.eq(c, "last_basis", at, str(max(fair["basis"])), day_iso(r["last_basis_quarter_start"]))
        a.eq(c, "days_in", at, days_in, r["days_in"])
        a.eq(c, "quarter_start", at, str(first), day_iso(r["quarter_start"]))
        a.eq(c, "weighted_forecast_usd", at, weighted, r["weighted_forecast_usd"], MONEY)
        pipeline = [v for (p, _), v in expected.items() if p in STAGES]
        a.eq(c, "pipeline_deals", at, len(pipeline), r["pipeline_deals"])
        amount = sum(v[0] for v in pipeline)
        a.eq(c, "pipeline_amount_usd", at, amount, r["pipeline_amount_usd"], MONEY)
        a.eq(c, "pipeline_value_usd", at, fair["pipeline_usd"], r["pipeline_value_usd"], MONEY)
    c = "quarter_forecast_deals"
    listed = {(r["part"], int(r["opportunity_id"])): r for r in rows(c, who)}
    a.eq(c, "deals", who, sorted(expected), sorted(listed))
    deals = {d["id"]: d for d in t.deals}
    for key, (amount, rate, basis) in expected.items():
        r = listed.get(key)
        if r is None:
            continue
        at = {**who, "deal": key}
        d = deals[key[1]]
        a.eq(c, "amount_usd", at, amount, r["amount_usd"], MONEY)
        a.eq(c, "rate", at, rate, r["rate"], RATIO)
        a.eq(c, "value_usd", at, amount * rate, r["value_usd"], MONEY)
        a.eq(c, "basis_quarter_start", at, basis, day_iso(r["basis_quarter_start"]))
        a.eq(c, "account_id", at, d["account"], str(r["account_id"]))
        a.eq(c, "owner_name", at, d["rep"], r["owner_name"])
        a.eq(c, "close_date", at, str(d["close"]), day_iso(r["close_date"]))
    if who:
        return
    # The deals behind each rate (every deal, so once), with what became of them.
    c = "quarter_rate_deals"
    want: dict[tuple[str, str, int], tuple[float, str]] = {}
    for q in fair["basis"]:
        end = add_months(q, 3) - timedelta(days=1)
        for i, s in memo[(q, days_in)].due:
            d = deals[i]
            if i in t.wins and q <= t.wins[i] <= end:
                outcome = "won_in_quarter"
            elif d["won"]:
                outcome = "won_later"
            else:
                outcome = "lost" if d["stage"] == "lost" else "open"
            want[(s.stage, str(q), i)] = (s.amount, outcome)
    got_rates = {
        (r["stage"], day_iso(r["quarter_start"]), int(r["opportunity_id"])): r for r in rows(c, {})
    }
    a.eq(c, "deals", {}, sorted(want), sorted(got_rates))
    for key, (amount, outcome) in want.items():
        r = got_rates.get(key)
        if r is None:
            continue
        a.eq(c, "amount_usd", {"deal": key}, amount, r["amount_usd"], MONEY)
        a.eq(c, "outcome", {"deal": key}, outcome, r["outcome"])
    for stage, (due, won) in fair["rates"].items():
        mine = [v for k, v in want.items() if k[0] == stage]
        a.eq(c, f"{stage}.due", {}, due, len(mine))
        a.eq(c, f"{stage}.won", {}, won, sum(v[1] == "won_in_quarter" for v in mine))


def ran(forecast: float | None, actual: float) -> str | None:
    """Which way a forecast missed: 'high' above the actual, 'low' below, None if neither."""
    if forecast is None or abs(forecast - actual) < MONEY:
        return None
    return "high" if forecast > actual else "low"


def day_iso(v: Any) -> str | None:
    return None if v is None else str(v)[:10]


def headline(t: Truth, a: Audit, f: dict) -> None:
    deals = t.due_in(f)
    won = [d for d in deals if d["won"]]
    due = [d for d in deals if d["due"]]
    past = [d for d in deals if d["past"]]
    won_usd = sum(d["usd"] for d in won)
    weighted = sum(d["weighted"] for d in due)
    open_usd = sum(d["usd"] for d in due)
    target = t.target(f)
    left = None if target is None else max(target - won_usd, 0)
    got = rows("sales_headline", f)[0]
    c = "sales_headline"
    money = {
        "won_usd": won_usd,
        "weighted_usd": weighted,
        "forecast_usd": won_usd + weighted,
        "open_usd": open_usd,
        "overdue_usd": sum(d["usd"] for d in past),
        "target_usd": target,
        "remaining_usd": left,
        "excess_usd": None if left is None else max(open_usd - left, 0),
        "shortfall_usd": None if left is None else max(left - open_usd, 0),
        "won_gap_usd": None if target is None else won_usd - target,
        "forecast_gap_usd": None if target is None else won_usd + weighted - target,
    }
    for figure, value in money.items():
        a.eq(c, figure, f, value, got[figure], MONEY)
    counts = {"won_deals": len(won), "open_deals": len(due), "overdue_deals": len(past)}
    for figure, value in counts.items():
        a.eq(c, figure, f, value, got[figure])
    ratios = {
        "attainment": share(won_usd, target),
        "forecast_attainment": share(won_usd + weighted, target),
    }
    for figure, value in ratios.items():
        a.eq(c, figure, f, value, got[figure], RATIO)
    a.eq(c, "coverage", f, share(open_usd, left), got["coverage"], 1e-5)
    met = None if target is None else won_usd >= target
    a.eq(c, "is_target_met", f, met, got["is_target_met"])


def ratios_of(deals: list[dict], first: date, last: date) -> dict[str, Any]:
    """Win rate, cycle (won deals) and median won deal, as metrics.yml defines them."""
    closed = [d for d in deals if d["closed"] and first <= d["close"] <= last]
    won = [d for d in closed if d["won"]]
    return {
        "closed_deals": len(closed),
        "won_deals": len(won),
        "win_rate": share(len(won), len(closed)),
        "sales_cycle_days": median([d["cycle"] for d in won if d["cycle"] is not None]),
        "deal_size_usd": median([d["amount"] for d in won if d["amount"] is not None]),
    }


def sales_ratios(t: Truth, a: Audit, f: dict) -> None:
    for basis in ("90", "30", None):
        first, last = t.window(f, basis)
        params = {**f, **({"basis_days": basis} if basis else {})}
        got = rows("sales_ratios", params)
        if last < first:
            continue  # a period that hasn't started: nothing to measure
        got = got[0]
        length = last - first + timedelta(days=1)
        now = ratios_of(t.select(f), first, last)
        before = ratios_of(t.select(f), first - length, first - timedelta(days=1))
        c = "sales_ratios"
        a.eq(c, "first_day", params, first, day_of(got["first_day"]))
        a.eq(c, "last_day", params, last, day_of(got["last_day"]))
        for figure, value in now.items():
            a.eq(c, figure, params, value, got[figure], RATIO)
        changes = {
            "win_rate": "win_rate_change",
            "sales_cycle_days": "sales_cycle_change_days",
            "deal_size_usd": "deal_size_change_usd",
        }
        for figure, column in changes.items():
            moved = (
                None
                if now[figure] is None or before[figure] is None
                else now[figure] - before[figure]
            )
            a.eq(c, column, params, moved, got[column], RATIO)
        for figure in ("closed_deals", "won_deals"):
            a.eq(c, f"previous_{figure}", params, before[figure], got[f"previous_{figure}"])
        for figure in ("win_rate", "sales_cycle_days", "deal_size_usd"):
            name = f"previous_{figure}"
            a.eq(c, name, params, before[figure], got[name], RATIO)


def composition(t: Truth, a: Audit, f: dict) -> None:
    deals = t.due_in(f)
    parts = {"won": [d["usd"] for d in deals if d["won"]]}
    for stage in STAGES:
        parts[stage] = [d["weighted"] for d in deals if d["due"] and d["stage"] == stage]
    total = sum(sum(v) for v in parts.values())
    got = {r["part"]: r for r in rows("forecast_composition", f)}
    c = "forecast_composition"
    a.eq(c, "parts", f, sorted(parts), sorted(got))
    for part, values in parts.items():
        a.eq(c, f"{part}.value_usd", f, sum(values), got[part]["value_usd"], MONEY)
        a.eq(c, f"{part}.deals", f, len(values), got[part]["deals"])
        a.eq(c, "forecast_usd", f, total, got[part]["forecast_usd"], MONEY)
        a.eq(c, f"{part}.share", f, share(sum(values), total), got[part]["share"], RATIO)
    composition_working(t, a, f, deals, got)


def composition_working(t: Truth, a: Audit, f: dict, deals: list[dict], got: dict) -> None:
    """How each part is arrived at: deal value times chance of winning, and the deals."""
    c = "forecast_composition"
    counted = [d for d in deals if d["won"] or d["due"]]
    past = [d for d in deals if d["past"]]
    for part in ("won", *STAGES):
        r = got[part]
        own = [d for d in counted if ("won" if d["won"] else d["stage"]) == part]
        a.eq(c, f"{part}.amount_usd", f, sum(d["usd"] for d in own), r.get("amount_usd"), MONEY)
        missing = sum(d["amount"] is None for d in own)
        a.eq(c, f"{part}.no_amount_deals", f, missing, r.get("no_amount_deals"))
        closed, wins = (None, None) if part == "won" else t.rates[part]
        chance = 1.0 if part == "won" else t.prob[part]
        a.eq(c, f"{part}.probability", f, chance, r.get("probability"), RATIO)
        a.eq(c, f"{part}.rate_closed_deals", f, closed, r.get("rate_closed_deals"))
        a.eq(c, f"{part}.rate_won_deals", f, wins, r.get("rate_won_deals"))
        lost = None if part == "won" else closed - wins
        a.eq(c, f"{part}.rate_lost_deals", f, lost, r.get("rate_lost_deals"))
        a.eq(c, "all_deals", f, len(counted), r.get("all_deals"))
        value = sum(d["usd"] for d in counted)
        a.eq(c, "all_amount_usd", f, value, r.get("all_amount_usd"), MONEY)
        a.eq(c, "past_due_deals", f, len(past), r.get("past_due_deals"))
        value = sum(d["usd"] for d in past)
        a.eq(c, "past_due_usd", f, value, r.get("past_due_usd"), MONEY)

    c = "composition_deals"
    listed = {str(r["opportunity_id"]): r for r in rows(c, f)}
    a.eq(c, "ids", f, sorted(str(d["id"]) for d in counted), sorted(listed))
    for d in counted:
        r = listed.get(str(d["id"]))
        if r is None:
            continue
        at = {**f, "deal": d["id"]}
        part = "won" if d["won"] else d["stage"]
        a.eq(c, "part", at, part, r["part"])
        a.eq(c, "account_id", at, d["account"], str(r["account_id"]))
        a.eq(c, "owner_name", at, t.reps[d["owner_id"]]["name"], r["owner_name"])
        a.eq(c, "amount_usd", at, d["amount"], r["amount_usd"], MONEY)
        chance = 1.0 if d["won"] else t.prob[d["stage"]]
        a.eq(c, "win_probability", at, chance, r["win_probability"], RATIO)
        worth = d["usd"] if d["won"] else d["weighted"]
        a.eq(c, "counted_usd", at, worth, r["counted_usd"], MONEY)
        a.eq(c, "close_date", at, str(d["close"]), str(r["close_date"])[:10])


def by_stage(t: Truth, a: Audit, f: dict) -> None:
    due = [d for d in t.due_in(f) if d["due"]]
    got = rows("pipeline_by_stage", f)
    c = "pipeline_by_stage"
    a.eq(c, "order", f, list(STAGES), [r["stage"] for r in got])
    for r in got:
        stage = [d for d in due if d["stage"] == r["stage"]]
        name = r["stage"]
        a.eq(c, f"{name}.open_usd", f, sum(d["usd"] for d in stage), r["open_usd"], MONEY)
        a.eq(c, f"{name}.deals", f, len(stage), r["deals"])
        weighted = sum(d["weighted"] for d in stage)
        a.eq(c, f"{name}.weighted_usd", f, weighted, r["weighted_usd"], MONEY)
    past = [d for d in t.due_in(f) if d["past"]]
    first = got[0]
    a.eq(c, "all_deals", f, len(due), first["all_deals"])
    a.eq(c, "all_open_usd", f, sum(d["usd"] for d in due), first["all_open_usd"], MONEY)
    a.eq(c, "past_due_deals", f, len(past), first["past_due_deals"])
    a.eq(c, "past_due_usd", f, sum(d["usd"] for d in past), first["past_due_usd"], MONEY)
    # The headline total: every open deal due in the period, on time or past its close date.
    every = due + past
    a.eq(c, "total_open_deals", f, len(every), first.get("total_open_deals"))
    total = sum(d["usd"] for d in every)
    a.eq(c, "total_open_usd", f, total, first.get("total_open_usd"), MONEY)


def trend(t: Truth, a: Audit, f: dict) -> None:
    deals = t.due_in(f)
    targets = t.daily_targets(f)
    dates_only = {k: v for k, v in f.items() if k.startswith("date_")}
    spine = {d["close"] for d in deals} | set(t.daily_targets(dates_only))
    got = rows("bookings_trend", f)
    c = "bookings_trend"
    a.eq(c, "days", f, len(spine), len(got))
    by_day: dict[date, list] = defaultdict(list)
    for d in deals:
        by_day[d["close"]].append(d)
    won = weighted = target = 0.0
    for day, r in zip(sorted(spine), got, strict=False):
        won += sum(d["usd"] for d in by_day[day] if d["won"])
        weighted += sum(d["weighted"] for d in by_day[day])
        target += targets.get(day, 0.0)
        at = {**f, "day": str(day)}
        actual = won if day <= t.as_of else None
        forecast = won + weighted if day >= t.as_of else None
        a.eq(c, "day", at, day, day_of(r["day"]))
        a.eq(c, "actual_usd", at, actual, r["actual_usd"], MONEY)
        a.eq(c, "forecast_usd", at, forecast, r["forecast_usd"], MONEY)
        a.eq(c, "target_usd", at, target if targets else None, r["target_usd"], MONEY)


def _year_before(d: date) -> date:
    leap_day = d.month == 2 and d.day == 29
    return d.replace(year=d.year - 1, day=28 if leap_day else d.day)


def by_month(t: Truth, a: Audit, f: dict) -> None:
    who_free = {k: v for k, v in f.items() if k not in ("segment", "lead_source")}
    months: dict[date, list[date]] = defaultdict(list)
    for day in t.daily_targets(who_free):
        months[date(day.year, day.month, 1)].append(day)
    targets = t.daily_targets(f)
    got = rows("forecast_by_month", f)
    c = "forecast_by_month"
    a.eq(c, "months", f, sorted(months), [day_of(r["month"]) for r in got])
    deals = t.select(f)
    for r in got:
        month = day_of(r["month"])
        if month not in months:
            continue
        first, last = min(months[month]), max(months[month])
        here = [d for d in deals if first <= d["close"] <= last]
        earlier = [d for d in deals if _year_before(first) <= d["close"] <= _year_before(last)]
        at = {**f, "month": str(month)}
        target = sum(targets[x] for x in months[month]) if targets else None
        a.eq(c, "won_usd", at, sum(d["usd"] for d in here if d["won"]), r["won_usd"], MONEY)
        a.eq(c, "weighted_usd", at, sum(d["weighted"] for d in here), r["weighted_usd"], MONEY)
        a.eq(c, "target_usd", at, target, r["target_usd"], MONEY)
        before = sum(d["usd"] for d in earlier if d["won"])
        a.eq(c, "won_year_before_usd", at, before, r["won_year_before_usd"], MONEY)


def deal_lists(t: Truth, a: Audit, f: dict) -> None:
    due = [d for d in t.due_in(f) if d["due"]]
    largest = sorted(due, key=lambda d: (-(d["amount"] or -1), d["close"], d["id"]))[:5]
    got = rows("top_deals", f)
    accounts = [str(r["account_id"]) for r in got]
    a.eq("top_deals", "accounts", f, [d["account"] for d in largest], accounts)
    listed = sum(d["usd"] for d in largest) if largest else None
    a.eq("top_deals", "listed_usd", f, listed, got[0]["listed_usd"] if got else None, MONEY)
    past = [d for d in t.select(f) if d["past"]]
    moved = [d for d in due if d["moves"] >= 2]
    got = rows("attention_deals", f)
    for reason, expected in (("past_due", past), ("moved", moved)):
        shown = [r for r in got if r["reason"] == reason]
        if shown:
            usd = sum(d["usd"] for d in expected)
            a.eq("attention_deals", "reason_deals", f, len(expected), shown[0]["reason_deals"])
            a.eq("attention_deals", "reason_usd", f, usd, shown[0]["reason_usd"], MONEY)
        a.eq("attention_deals", f"{reason}.deals", f, len(expected), len(shown))
        a.eq("attention_deals", f"{reason}.usd", f, sum(d["usd"] for d in expected),
             sum(r["amount_usd"] or 0 for r in shown), MONEY)  # fmt: skip


def reps(t: Truth, a: Audit, f: dict) -> None:
    days = {k: v for k, v in f.items() if k.startswith("date_")}
    with_target = {
        r: target
        for r in t.reps
        if (not f.get("owner_id") or r == f["owner_id"])
        and (target := t.target(days, r)) is not None
    }
    sums = {}
    for r in with_target:
        own = [d for d in t.deals if d["owner_id"] == r and t.within(d["close"], days)]
        won = sum(d["usd"] for d in own if d["won"])
        sums[r] = (won, won + sum(d["weighted"] for d in own))
    below = {r for r, v in with_target.items() if v > 0 and sums[r][1] < v}
    got = rows("reps_below_target", f)
    names = sorted(t.reps[r]["name"] for r in below)
    a.eq("reps_below_target", "reps", f, names, sorted(r["rep_name"] for r in got))
    if got:
        counted = sum(1 for v in with_target.values() if v > 0)
        a.eq("reps_below_target", "reps_with_target", f, counted, got[0]["reps_with_target"])
        a.eq("reps_below_target", "reps_below", f, len(below), got[0]["reps_below"])
    by_name = {t.reps[r]["name"]: r for r in below}
    for row in got:
        if (r := by_name.get(row["rep_name"])) is None:
            continue
        at = {**f, "rep": row["rep_name"]}
        c = "reps_below_target"
        a.eq(c, "target_usd", at, with_target[r], row["target_usd"], MONEY)
        a.eq(c, "forecast_usd", at, sums[r][1], row["forecast_usd"], MONEY)
        a.eq(c, "short_usd", at, with_target[r] - sums[r][1], row["short_usd"], MONEY)

    card = {r["rep_id"]: r for r in rows("rep_scorecard", {**f, "basis_days": "90"})}
    c = "rep_scorecard"
    a.eq(c, "reps", f, sorted(with_target), sorted(card))
    first, last = t.window(days, "90")
    year = {"date_from": str(last - timedelta(days=364)), "date_to": str(last)}
    for r in sorted(set(with_target) & set(card)):
        got_r, at = card[r], {**f, "rep": t.reps[r]["name"]}
        own = [d for d in t.deals if d["owner_id"] == r]
        ratios = ratios_of(own, first, last)
        won_amounts = [
            d["amount"]
            for d in own
            if d["won"] and d["amount"] is not None and first <= d["close"] <= last
        ]
        open_deals = [d for d in own if d["open"]]
        velocity = None
        if won_amounts and ratios["sales_cycle_days"]:
            average = statistics.fmean(won_amounts)
            velocity = len(open_deals) * average * ratios["win_rate"]
            velocity /= ratios["sales_cycle_days"]
        year_target = t.target(year, r)
        year_won = sum(d["usd"] for d in own if d["won"] and t.within(d["close"], year))
        clean = share(sum(d["clean"] for d in open_deals), len(open_deals))
        money = {
            "target_usd": with_target[r],
            "won_usd": sums[r][0],
            "forecast_usd": sums[r][1],
            "created_usd": sum(d["usd"] for d in own if t.within(d["created"], days)),
        }
        for figure, value in money.items():
            a.eq(c, figure, at, value, got_r[figure], MONEY)
        exact = {
            "attainment": share(sums[r][0], with_target[r]),
            "year_attainment": share(year_won, year_target),
            "closed_deals": ratios["closed_deals"],
            "win_rate": ratios["win_rate"],
            "sales_cycle_days": ratios["sales_cycle_days"],
            "open_deals": len(open_deals),
            "overdue_deals": sum(d["past"] for d in own),
            "clean_share": clean,
        }
        for figure, value in exact.items():
            a.eq(c, figure, at, value, got_r[figure], RATIO)
        a.eq(c, "velocity_usd_per_day", at, velocity, got_r["velocity_usd_per_day"], 0.01)


def target_settings(t: Truth, a: Audit) -> None:
    for q in sorted({q for _, q in t.targets}):
        got = {r["rep_id"]: r for r in rows("target_settings", {"quarter_start": str(q)})}
        expected = {r: v for (r, quarter), v in t.targets.items() if quarter == q}
        at = {"quarter_start": str(q)}
        a.eq("target_settings", "reps", at, sorted(expected), sorted(got))
        for r in sorted(set(expected) & set(got)):
            who = {**at, "rep": t.reps[r]["name"]}
            a.eq("target_settings", "target_usd", who, expected[r][0], got[r]["target_usd"], MONEY)
            seeded = got[r]["seeded_target_usd"]
            a.eq("target_settings", "seeded_target_usd", who, expected[r][1], seeded, MONEY)


def quarters(t: Truth, a: Audit, who: dict) -> None:
    """Forecast track record, slippage, movement and open pipeline by month."""
    firsts = [date(y, m, 1) for y in (2025, 2026) for m in (1, 4, 7, 10)]
    selected = t.select(who)
    allowed = {d["id"] for d in selected}
    record = {day_of(r["quarter_start"]): r for r in rows("forecast_track_record", who)}
    slipped = {day_of(r["quarter_start"]): r for r in rows("slippage_by_quarter", who)}
    history = t.history
    misses: list[float] = []
    pairs: list[tuple[float, float]] = []  # (weighted, quarter-end) accuracy, same quarter
    for q in firsts:
        following = add_months(q, 3)
        last = following - timedelta(days=1)
        prob = history.probability(q)
        due = [
            (i, s)
            for i in sorted(allowed)
            if (s := history.state(i, q)) is not None and s.due_in(q, last)
        ]
        at = {**who, "quarter": str(q)}
        if due:
            late = sum(any(d >= q and c > last for d, c in history.closes[i]) for i, _ in due)
            got = slipped.get(q, {})
            c = "slippage_by_quarter"
            a.eq(c, "due_deals", at, len(due), got.get("due_deals"))
            a.eq(c, "slippage_rate", at, late / len(due), got.get("slippage_rate"), RATIO)
        if last <= t.as_of and due:
            forecast = sum(
                s.amount * (share(prob[s.stage][1], prob[s.stage][0]) or 0.0) for _, s in due
            )
            won = sum(d["usd"] for d in selected if d["won"] and q <= d["close"] <= last)
            got = record.get(q, {})
            c = "forecast_track_record"
            start = got.get("forecast_at_start_usd")
            a.eq(c, "forecast_at_start_usd", at, forecast, start, MONEY)
            a.eq(c, "won_usd", at, won, got.get("won_usd"), MONEY)
            miss = won / forecast - 1 if forecast else None
            a.eq(c, "miss_share", at, miss, got.get("miss_share"), RATIO)
            accuracy = 1 - abs(forecast - won) / won if won else None
            a.eq(c, "accuracy", at, accuracy, got.get("accuracy"), RATIO)
            if miss is not None:
                misses.append(miss)
            fair = quarter_forecast(history, t.wins, t.won_value, q, 0, allowed, t.memo)
            ours = None if fair is None else fair["value"]
            a.eq(c, "quarter_forecast_usd", at, ours, got.get("quarter_forecast_usd"), MONEY)
            ours_accuracy = None if ours is None or not won else 1 - abs(ours - won) / won
            a.eq(c, "quarter_accuracy", at, ours_accuracy, got.get("quarter_accuracy"), RATIO)
            a.eq(c, "weighted_ran", at, ran(forecast, won), got.get("weighted_ran"))
            a.eq(c, "quarter_ran", at, ran(ours, won), got.get("quarter_ran"))
            if accuracy is not None and ours_accuracy is not None:
                pairs.append((accuracy, ours_accuracy))
        every = history.rows
        history.rows = {i: row for i, row in every.items() if i in allowed}
        moves = movement(history, q, last, min(following, t.as_of + timedelta(days=1)))
        history.rows = every
        down = {"decreased", "moved_out", "lost", "won"}
        for r in rows("pipeline_movement", {**who, "quarter_start": str(q)}):
            value = moves.get(r["category"], 0.0)
            signed = -value if r["category"] in down else value
            a.eq("pipeline_movement", r["category"], at, signed, r["amount_usd"], MONEY)
    if record and misses:
        first = next(iter(record.values()))
        c = "forecast_track_record"
        a.eq(c, "quarters", who, len(misses), first["quarters"])
        a.eq(c, "lowest_miss", who, min(misses), first["lowest_miss"], RATIO)
        a.eq(c, "highest_miss", who, max(misses), first["highest_miss"], RATIO)
        a.eq(c, "compared_quarters", who, len(pairs), first["compared_quarters"])
        if pairs:
            weighted = statistics.fmean(w for w, _ in pairs)
            ours = statistics.fmean(q for _, q in pairs)
            closer = sum(q > w for w, q in pairs)
            a.eq(c, "average_accuracy", who, weighted, first["average_accuracy"], RATIO)
            a.eq(c, "average_quarter_accuracy", who, ours, first["average_quarter_accuracy"], RATIO)
            a.eq(c, "quarter_closer", who, closer, first["quarter_closer"])
    cells: dict[tuple, float] = defaultdict(float)
    for d in selected:
        if d["due"]:
            cells[(date(d["close"].year, d["close"].month, 1), d["stage"])] += d["usd"]
    by_stage_rows = rows("stage_by_close_month", who)
    got_cells = {(day_of(r["month"]), r["stage"]): r["open_usd"] for r in by_stage_rows}
    c = "stage_by_close_month"
    month_totals: dict[date, float] = defaultdict(float)
    for (month, _), value in cells.items():
        month_totals[month] += value
    for r in by_stage_rows:
        month = day_of(r["month"])
        at = {**who, "month": str(month)}
        a.eq(c, "month_open_usd", at, month_totals.get(month), r.get("month_open_usd"), MONEY)
    a.eq(c, "cells", who, sorted(cells), sorted(got_cells))
    for key, value in cells.items():
        a.eq(c, "open_usd", {**who, "cell": str(key)}, value, got_cells.get(key), MONEY)


# ── The Pipeline page's deal cards ───────────────────────────────────────
DIMENSIONS = ("segment", "lead_source", "rep", "team", "industry")


def grouped(deals: list[dict], dimension: str) -> dict[str, list[dict]]:
    groups: dict[str, list[dict]] = defaultdict(list)
    for d in deals:
        groups["all" if dimension == "all" else d[dimension]].append(d)
    return groups


def pipeline_cards(t: Truth, a: Audit, f: dict) -> None:
    selected = t.select(f)
    open_deals = [d for d in selected if d["open"]]
    created = [d for d in selected if t.within(d["created"], f)]
    closed = [d for d in selected if d["closed"] and t.within(d["close"], f)]
    won = [d for d in closed if d["won"]]
    total = lambda deals: sum(d["usd"] for d in deals)  # noqa: E731

    a.eq("open_pipeline", "open_pipeline_usd", f, total(open_deals),
         rows("open_pipeline", f)[0]["open_pipeline_usd"], MONEY)  # fmt: skip
    past = [d for d in open_deals if d["past"]]
    got = rows("open_pipeline", f)[0]
    a.eq("open_pipeline", "past_due_deals", f, len(past), got.get("past_due_deals"))
    a.eq("open_pipeline", "past_due_pipeline_usd", f, total(past),
         got.get("past_due_pipeline_usd"), MONEY)  # fmt: skip
    a.eq("pipeline_created", "pipeline_created_usd", f, total(created),
         rows("pipeline_created", f)[0]["pipeline_created_usd"], MONEY)  # fmt: skip
    a.eq("win_rate", "win_rate", f, share(len(won), len(closed)),
         rows("win_rate", f)[0]["win_rate"], RATIO)  # fmt: skip
    cycle = median([d["cycle"] for d in won if d["cycle"] is not None])
    a.eq("sales_cycle", "sales_cycle_days", f, cycle,
         rows("sales_cycle", f)[0]["sales_cycle_days"], RATIO)  # fmt: skip

    c = "open_pipeline_by_rep"
    expected = grouped(open_deals, "owner_id")
    got = {r["owner_id"]: r for r in rows(c, f)}
    a.eq(c, "reps", f, sorted(expected), sorted(got))
    for key, deals in expected.items():
        r = got.get(key, {})
        past = [d for d in deals if d["past"]]
        at = {**f, "rep": key}
        a.eq(c, "deals", at, len(deals), r.get("deals"))
        a.eq(c, "past_due_deals", at, len(past), r.get("past_due_deals"))
        a.eq(c, "open_pipeline_usd", at, total(deals), r.get("open_pipeline_usd"), MONEY)
        a.eq(c, "past_due_pipeline_usd", at, total(past), r.get("past_due_pipeline_usd"), MONEY)

    c = "pipeline_ageing"
    cells: dict[tuple, list] = defaultdict(list)
    for d in open_deals:
        bucket = next((label for top, label in AGES if d["age"] <= top), "Over 90 days")
        cells[(bucket, d["rep"])].append(d)
    got = {(r["age_bucket"], r["rep_name"]): r for r in rows(c, f)}
    a.eq(c, "cells", f, sorted(cells), sorted(got))
    for key, deals in cells.items():
        r = got.get(key, {})
        at = {**f, "cell": key}
        a.eq(c, "deals", at, len(deals), r.get("deals"))
        a.eq(c, "open_usd", at, total(deals), r.get("open_usd"), MONEY)
        past = total([d for d in deals if d["past"]])
        a.eq(c, "past_due_usd", at, past, r.get("past_due_usd"), MONEY)

    c = "win_rate_by_source"
    expected = grouped(closed, "lead_source")
    got = {r["lead_source"]: r for r in rows(c, f)}
    a.eq(c, "sources", f, sorted(expected), sorted(got))
    for key, deals in expected.items():
        r = got.get(key, {})
        at = {**f, "source": key}
        wins = [d for d in deals if d["won"]]
        a.eq(c, "win_rate", at, len(wins) / len(deals), r.get("win_rate"), RATIO)
        a.eq(c, "closed_opportunities", at, len(deals), r.get("closed_opportunities"))
        a.eq(c, "won_usd", at, total(wins), r.get("won_usd"), MONEY)

    c = "pipeline_by_month"
    cells = defaultdict(list)
    for d in created:
        cells[(date(d["created"].year, d["created"].month, 1), d["lead_source"])].append(d)
    got = {(day_of(r["month"]), r["lead_source"]): r for r in rows(c, f)}
    a.eq(c, "cells", f, sorted(cells), sorted(got))
    for key, deals in cells.items():
        r = got.get(key, {})
        at = {**f, "cell": key}
        a.eq(c, "opportunities", at, len(deals), r.get("opportunities"))
        a.eq(c, "pipeline_created_usd", at, total(deals), r.get("pipeline_created_usd"), MONEY)

    c = "deal_outcomes"
    got = {(r["dimension"], r["grp"]): r for r in rows(c, f)}
    expected = {(dim, k): v for dim in DIMENSIONS for k, v in grouped(created, dim).items()}
    a.eq(c, "groups", f, sorted(expected), sorted(got))
    for key, deals in expected.items():
        r = got.get(key, {})
        at = {**f, "group": key}
        wins = [d for d in deals if d["won"]]
        lost = [d for d in deals if d["closed"] and not d["won"]]
        still = [d for d in deals if d["open"]]
        ranks = [d["furthest"] for d in lost]
        for figure, value in (("deals", len(deals)), ("won", len(wins)), ("lost", len(lost)),
                              ("still_open", len(still))):  # fmt: skip
            a.eq(c, figure, at, value, r.get(figure))
        for figure, group in (("won_usd", wins), ("lost_usd", lost), ("open_usd", still)):
            a.eq(c, figure, at, total(group), r.get(figure), MONEY)
        a.eq(c, "won_share", at, len(wins) / len(deals), r.get("won_share"), RATIO)
        paying = [d for d in wins if d["first_payment"]]
        waiting = [d for d in wins if not d["first_payment"]]
        a.eq(c, "paying", at, len(paying), r.get("paying"))
        a.eq(c, "not_paying", at, len(waiting), r.get("not_paying"))
        a.eq(c, "paying_usd", at, total(paying), r.get("paying_usd"), MONEY)
        a.eq(c, "not_paying_usd", at, total(waiting), r.get("not_paying_usd"), MONEY)
        # The most common stage lost deals reached; the earliest when two tie.
        common = max(sorted(set(ranks)), key=ranks.count) if ranks else None
        a.eq(c, "lost_stage_rank", at, common, r.get("lost_stage_rank"))

    # The drivers rest on the period, or on the last N days ending with it.
    for basis in (None, "90", "30"):
        params = {**f, **({"basis_days": basis} if basis else {})}
        if basis:
            first, last = t.window(f, basis)
            in_period = {d["id"] for d in selected if d["closed"] and first <= d["close"] <= last}
        else:
            in_period = {d["id"] for d in closed}
        velocity(a, params, selected, in_period)


def velocity(a: Audit, f: dict, selected: list[dict], in_period: set) -> None:
    c = "sales_velocity"
    got = {(r["dimension"], r["grp"]): r for r in rows(c, f)}
    expected = {
        (dim, k): v
        for dim in ("all", *DIMENSIONS)
        for k, v in grouped(selected, dim).items()
        if any(d["open"] or d["id"] in in_period for d in v)
    }
    a.eq(c, "groups", f, sorted(expected), sorted(got))
    for key, deals in expected.items():
        r = got.get(key, {})
        at = {**f, "group": key}
        shut = [d for d in deals if d["id"] in in_period]
        wins = [d for d in shut if d["won"]]
        amounts = [d["amount"] for d in wins if d["amount"] is not None]
        average = statistics.fmean(amounts) if amounts else None
        rate = share(len(wins), len(shut))
        days = median([d["cycle"] for d in wins if d["cycle"] is not None])
        n = sum(d["open"] for d in deals)
        speed = n * average * rate / days if average is not None and days else None
        a.eq(c, "open_deals", at, n, r.get("open_deals"))
        a.eq(c, "closed_deals", at, len(shut), r.get("closed_deals"))
        a.eq(c, "avg_won_usd", at, average, r.get("avg_won_usd"), MONEY)
        a.eq(c, "win_rate", at, rate, r.get("win_rate"), RATIO)
        a.eq(c, "cycle_days", at, days, r.get("cycle_days"), RATIO)
        a.eq(c, "velocity_usd_per_day", at, speed, r.get("velocity_usd_per_day"), 0.01)


# ── What is checked, and what is not ─────────────────────────────────────
def coverage(audited: dict[str, int]) -> list[str]:
    spec = yaml.safe_load((mc.ROOT / "metrics" / "metrics.yml").read_text(encoding="utf-8"))
    golden: dict[str, list[str]] = defaultdict(list)
    for m in spec["metrics"]:
        if m["golden"].get("card"):
            golden[m["golden"]["card"]["name"]].append(m["name"])
    lines, unchecked = [], []
    for card in mc.load_cards():
        slug = Path(card.source).stem
        if card.collection == "Filter values":
            continue
        checks = []
        if slug in audited:
            checks.append(f"recalculated ({audited[slug]:,} figures)")
        if card.name in golden:
            checks.append(f"golden: {', '.join(golden[card.name])}")
        if checks:
            lines.append(f"  {slug:<28} {'; '.join(checks)}")
        else:
            unchecked.append(slug)
    lines.append(f"\nNOT CHECKED against an independent source: {len(unchecked)} cards")
    lines += [f"  {slug}" for slug in unchecked]
    return lines


def target_edits() -> list[tuple]:
    conn = connect("target_writer", os.environ["TARGET_WRITER_PASSWORD"])
    try:
        with conn.cursor() as cur:
            cur.execute(
                "select scope, subject_id, quarter_start, baseline_usd, growth_pct, "
                "adjustment_usd from app.sales_targets"
            )
            return cur.fetchall()
    finally:
        conn.close()


# The periods and filters tried (the semantic layer comparison uses the same ones).
PERIODS: list[dict[str, str]] = [
    {"date_from": "2026-10-01", "date_to": "2026-12-31"},
    {"date_from": "2026-07-01", "date_to": "2026-09-30"},
    {"date_from": "2026-04-01", "date_to": "2026-06-30"},
    {"date_from": "2025-01-01", "date_to": "2025-03-31"},
    {"date_from": "2026-10-01", "date_to": "2026-10-31"},
    {"date_from": "2026-10-15", "date_to": "2026-10-21"},
    {"date_from": "2026-08-07", "date_to": "2026-11-18"},
    {"date_from": "2025-11-01", "date_to": "2026-10-31"},
    {},
]


def who_filters(t: Truth) -> list[dict[str, str]]:
    top_rep = max(t.reps, key=lambda r: sum(d["usd"] for d in t.deals if d["owner_id"] == r))
    story_rep = t.owner_id[int(t.cfg["stories"]["slipping_rep"]["rep"])]
    return [
        {},
        {"segment": "smb"},
        {"segment": "enterprise"},
        {"lead_source": "partner"},
        {"lead_source": "unknown"},
        {"owner_id": top_rep},
        {"owner_id": story_rep},
    ]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--scale", type=float, default=1.0, help="the scale of the loaded data")
    args = ap.parse_args(argv)

    from accuracy_accounts import health_and_accounts
    from accuracy_revenue import revenue_and_payments

    edits = target_edits()
    t = Truth(args.scale, edits)
    a = Audit()

    periods = PERIODS
    whos = who_filters(t)
    for period in periods:
        for who in whos:
            f = {**period, **who}
            for check in (
                headline,
                sales_ratios,
                composition,
                by_stage,
                by_month,
                deal_lists,
                pipeline_cards,
                needed_coverage,
            ):
                check(t, a, f)
            if "segment" not in who and "lead_source" not in who:
                reps(t, a, f)
        # The day-by-day trend is long: a few filters are enough to exercise it.
        for who in [whos[0], whos[1], whos[-1]]:
            trend(t, a, {**period, **who})
    target_settings(t, a)
    stage_rate_deals(t, a)
    for who in whos:
        quarters(t, a, who)
        quarter_end(t, a, who, t.memo)
    revenue_and_payments(t, a, periods)
    health_and_accounts(t, a)

    print(f"Accuracy test, scale {args.scale:g}: {len(periods)} periods x {len(whos)} filters")
    if edits:
        print(f"  {len(edits)} dashboard target edit(s) applied to the expected values")
    print("\nCoverage by card:")
    print("\n".join(coverage(dict(a.checked))))
    total = sum(a.checked.values())
    if a.failures:
        by_figure: dict[str, list[str]] = defaultdict(list)
        for figure, detail in a.failures:
            by_figure[figure].append(detail)
        print(f"\n{len(a.failures):,} of {total:,} recalculated figures DISAGREE:")
        for figure, found in sorted(by_figure.items()):
            print(f"FAIL  {figure}: {len(found)} cases, e.g. {found[0]}")
        return 1
    print(f"\nPASS  all {total:,} recalculated figures agree with the dashboard")
    return 0


if __name__ == "__main__":
    sys.modules.setdefault("accuracy", sys.modules[__name__])
    sys.exit(main())

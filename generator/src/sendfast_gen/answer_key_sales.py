"""Expected values for the sales metrics (Stage 7B), from the generator's truth.

Written independently of the dbt models, in plain Python over the same definitions, so that the
two can disagree. "State at D" is a deal before the start of day D: its latest stage, amount and
close date dated earlier than D. Values are what the CRM shows (a bad close date included).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

import pandas as pd

from .world import World, add_months, opt

GOLDEN_QUARTER = date(2026, 7, 1)
STAGES = ("discovery", "qualified", "proposal", "negotiation")
CLOSED = ("won", "lost")


@dataclass(frozen=True)
class State:
    stage: str
    stage_date: date
    amount: float
    close: date

    @property
    def closed(self) -> bool:
        return self.stage in CLOSED

    def due_in(self, first: date, last: date) -> bool:
        return not self.closed and first <= self.close <= last


class Deals:
    """Deals on real accounts with their dated histories."""

    def __init__(self, w: World, opps: pd.DataFrame):
        self.rows = {int(r.opp_id): r for r in opps.itertuples()}
        self.stages: dict[int, list[tuple[date, str]]] = {i: [] for i in self.rows}
        self.amounts: dict[int, list[tuple[date, float]]] = {i: [] for i in self.rows}
        self.closes: dict[int, list[tuple[date, date]]] = {i: [] for i in self.rows}
        for r in w.stage_history.sort_values(["opp_id", "entered_at"]).itertuples():
            if r.opp_id in self.stages:
                self.stages[r.opp_id].append((r.entered_at.date(), r.stage))
        for r in w.deal_history.sort_values(["opp_id", "changed_at"]).itertuples():
            if r.opp_id not in self.rows:
                continue
            if r.field == "amount":
                self.amounts[r.opp_id].append((r.changed_at.date(), float(r.amount_usd)))
            else:
                self.closes[r.opp_id].append((r.changed_at.date(), r.close_date))

    def state(self, opp_id: int, before: date) -> State | None:
        if self.rows[opp_id].created_date >= before:
            return None
        stages = [s for s in self.stages[opp_id] if s[0] < before]
        amounts = [a for d, a in self.amounts[opp_id] if d < before]
        closes = [c for d, c in self.closes[opp_id] if d < before]
        if not stages:
            return None
        return State(stages[-1][1], stages[-1][0], amounts[-1] if amounts else 0.0, closes[-1])

    def probability(self, before: date) -> dict[str, tuple[int, int]]:
        """Stage -> (closed, won) among deals closed in the 12 months before `before`."""
        since = date(before.year - 1, before.month, before.day)
        counts = {s: [0, 0] for s in STAGES}
        for opp_id in self.rows:
            now = self.state(opp_id, before)
            if now is None or not now.closed or now.stage_date < since:
                continue
            for stage in {s for d, s in self.stages[opp_id] if d < before and s in STAGES}:
                counts[stage][0] += 1
                counts[stage][1] += now.stage == "won"
        return {s: (c, won) for s, (c, won) in counts.items()}


def _share(part: float, whole: float) -> float | None:
    return part / whole if whole else None


# ── Quarter-end forecast (docs/proposals/2026-12-01-quarter-end-forecast.md) ──
FIRST_QUARTER = date(2025, 1, 1)  # dbt var first_quarter_start
QUARTER_FORECAST = (
    "Current quarter, made as of the as-of date: won so far, plus each open opportunity due by the "
    "quarter's end times its stage's rate of winning within the quarter, plus expected new "
    "business. Rates and new business come from up to 4 earlier quarters, measured the same "
    "number of days into each."
)


def quarter_point(first: date, days_in: int) -> date:
    """The day a forecast is made: `days_in` days into the quarter, at most its last day + 1."""
    return min(first + timedelta(days=days_in), add_months(first, 3))


@dataclass(frozen=True)
class QuarterParts:
    won: tuple[int, ...]  # won already at the point, close date in the quarter
    due: tuple[tuple[int, State], ...]  # open at the point and due by the quarter's end
    outside: tuple[int, ...]  # won with a close date in the quarter, but neither of those


def quarter_parts(
    deals: Deals, wins: dict[int, date], first: date, days_in: int, ids
) -> QuarterParts:
    point = quarter_point(first, days_in)
    last = add_months(first, 3) - timedelta(days=1)
    earliest = max(first, point - timedelta(days=1))
    won, due, outside = [], [], []
    for i in sorted(ids):
        s = deals.state(i, point)
        in_quarter = i in wins and first <= wins[i] <= last
        if s is not None and not s.closed and earliest <= s.close <= last:
            due.append((i, s))
        elif in_quarter and s is not None and s.stage == "won":
            won.append(i)
        elif in_quarter:
            outside.append(i)
    return QuarterParts(tuple(won), tuple(due), tuple(outside))


def quarter_forecast(
    deals: Deals,
    wins: dict[int, date],
    usd: dict[int, float],
    first: date,
    days_in: int,
    ids,
    memo: dict | None = None,
) -> dict[str, Any] | None:
    """The quarter-end forecast made `days_in` days into the quarter starting `first`, for the
    deals `ids`. Rates use every deal; None when no earlier quarter exists."""
    basis = [q for q in (add_months(first, -3 * j) for j in range(1, 5)) if q >= FIRST_QUARTER]
    if not basis:
        return None
    memo = {} if memo is None else memo
    counts = {s: [0, 0] for s in STAGES}
    outside = 0.0
    for q in basis:
        key = (q, days_in)
        if key not in memo:
            memo[key] = quarter_parts(deals, wins, q, days_in, deals.rows)
        last = add_months(q, 3) - timedelta(days=1)
        for i, s in memo[key].due:
            counts[s.stage][0] += 1
            counts[s.stage][1] += i in wins and q <= wins[i] <= last
        outside += sum(usd[i] for i in memo[key].outside if i in ids)
    rates = {s: _share(won, n) or 0.0 for s, (n, won) in counts.items()}
    now = quarter_parts(deals, wins, first, days_in, ids)
    won = sum(usd[i] for i in now.won)
    pipeline = sum(s.amount * rates[s.stage] for _, s in now.due)
    new = outside / len(basis)
    return {
        "value": won + pipeline + new,
        "won_usd": won,
        "pipeline_usd": pipeline,
        "new_business_usd": new,
        "quarters": len(basis),
        "rates": {s: tuple(c) for s, c in counts.items()},
        "basis": basis,
        "parts": now,
    }


def movement(deals: Deals, first: date, last: date, cutoff: date) -> dict[str, float]:
    totals: dict[str, float] = {}

    def add(category: str, amount: float) -> None:
        totals[category] = totals.get(category, 0.0) + amount

    for opp_id, deal in deals.rows.items():
        end = deals.state(opp_id, cutoff)
        if end is None:
            continue
        start = deals.state(opp_id, first)
        in_start = start is not None and start.due_in(first, last)
        in_end = end.due_in(first, last)
        closed = end.closed and end.stage_date >= first
        if not (in_start or in_end or closed):
            continue
        first_amount = deals.amounts[opp_id][0][1] if deals.amounts[opp_id] else 0.0
        entry = start.amount if start is not None else first_amount
        add("start" if in_start else "created" if deal.created_date >= first else "moved_in", entry)
        if end.amount != entry:
            add("increased" if end.amount > entry else "decreased", abs(end.amount - entry))
        add("end" if in_end else end.stage if closed else "moved_out", end.amount)
    return totals


def sales_metrics(w: World, opps: pd.DataFrame, metric) -> dict[str, Any]:
    as_of = w.as_of
    today = as_of + timedelta(days=1)
    q_first = GOLDEN_QUARTER
    q_next = add_months(q_first, 3)
    q_last = q_next - timedelta(days=1)
    now_first = date(as_of.year, 3 * ((as_of.month - 1) // 3) + 1, 1)
    now_last = add_months(now_first, 3) - timedelta(days=1)
    deals = Deals(w, opps)
    amount = opps["amount_usd"].map(lambda a: 0.0 if opt(a) is None else float(a))
    opps = opps.assign(usd=amount)

    def due(first: date, last: date) -> pd.Series:
        return pd.Series(
            [first <= d <= last for d in opps["observed_close_date"]], index=opps.index
        )

    won_q = opps[opps["is_won"] & due(q_first, q_last)]
    won_now = opps[opps["is_won"] & due(now_first, now_last)]
    open_now = opps[~opps["is_closed"] & due(now_first, now_last)]
    past_due = pd.Series(
        [d < as_of for d in open_now["observed_close_date"]], index=open_now.index, dtype=bool
    )
    upcoming, overdue = open_now[~past_due], open_now[past_due]
    prob_now = deals.probability(today)
    weighted = sum(
        r.usd * (_share(prob_now[r.stage][1], prob_now[r.stage][0]) or 0.0)
        for r in upcoming.itertuples()
    )

    m: dict[str, Any] = {}
    m["won_usd"] = metric(
        won_q["usd"].sum(),
        "Sum of amount_usd of won opportunities with close_date in the golden quarter.",
        deals=len(won_q),
    )
    m["stage_probability"] = {
        "value": {s: _round(_share(won, c)) for s, (c, won) in prob_now.items()},
        "closed_deals": {s: c for s, (c, _) in prob_now.items()},
        "won_deals": {s: won for s, (_, won) in prob_now.items()},
        "definition": "Of opportunities that entered the stage and closed in the 12 months up to "
        "the as-of date, the share won.",
    }
    m["weighted_pipeline_usd"] = metric(
        weighted,
        "Open opportunities due in the current quarter and not past due: amount_usd times the "
        "probability of their current stage, summed.",
        open_usd=upcoming["usd"].sum(),
        overdue_usd=overdue["usd"].sum(),
    )
    m["forecast_usd"] = metric(
        won_now["usd"].sum() + weighted,
        "Won in the current quarter plus its weighted pipeline; past-due opportunities are left "
        "out.",
        won_usd=won_now["usd"].sum(),
        weighted_usd=weighted,
    )

    names = {r.rep_id: f"{r.first_name} {r.last_name}" for r in w.reps.itertuples()}
    seeded = w.targets[w.targets["quarter_start"] == q_first]
    by_rep = won_q.groupby("owner_rep")["usd"].sum()
    rows = {
        names[t.rep_id]: (float(by_rep.get(t.rep_id, 0.0)), float(t.target_usd))
        for t in seeded.itertuples()
    }
    m["target_attainment"] = {
        "value": {n: _round(_share(won, t)) for n, (won, t) in rows.items()},
        "won_usd": {n: _round(won) for n, (won, _) in rows.items()},
        "target_usd": {n: t for n, (_, t) in rows.items()},
        "definition": "Per rep in the golden quarter: won amount_usd / seeded target. Dashboard "
        "edits to targets are left out of checks.",
    }

    target_now = float(w.targets.loc[w.targets["quarter_start"] == now_first, "target_usd"].sum())
    remaining = target_now - float(won_now["usd"].sum())
    m["pipeline_coverage"] = metric(
        _share(upcoming["usd"].sum(), max(remaining, 0.0)),
        "Current quarter: open pipeline due and not past due / (seeded targets - won). Empty when "
        "nothing remains to be won.",
        open_usd=upcoming["usd"].sum(),
        target_usd=target_now,
        won_usd=won_now["usd"].sum(),
    )

    due_at_start, slipped, forecast = 0, 0, 0.0
    prob_then = deals.probability(q_first)
    for opp_id in deals.rows:
        start = deals.state(opp_id, q_first)
        if start is None or not start.due_in(q_first, q_last):
            continue
        due_at_start += 1
        closed, won = prob_then.get(start.stage, (0, 0))
        forecast += start.amount * (_share(won, closed) or 0.0)
        slipped += any(d >= q_first and c > q_last for d, c in deals.closes[opp_id])
    m["slippage_rate"] = metric(
        _share(slipped, due_at_start),
        "Of opportunities open and due in the golden quarter at its start, the share whose close "
        "date was later moved past the quarter's end.",
        due_deals=due_at_start,
        slipped_deals=slipped,
    )
    actual = float(won_q["usd"].sum())
    m["forecast_accuracy"] = metric(
        None if actual == 0 else 1 - abs(forecast - actual) / actual,
        "Golden quarter: 1 - abs(forecast at quarter start - won) / won. Can be negative; empty "
        "when nothing was won.",
        forecast_at_start_usd=forecast,
        won_usd=actual,
    )
    wins = {int(r.opp_id): r.observed_close_date for r in opps.itertuples() if r.is_won}
    usd = {int(r.opp_id): float(r.usd) for r in opps.itertuples()}
    fair = quarter_forecast(deals, wins, usd, now_first, (today - now_first).days, deals.rows)
    assert fair is not None
    m["quarter_end_forecast_usd"] = metric(
        fair["value"],
        QUARTER_FORECAST,
        won_usd=fair["won_usd"],
        pipeline_usd=fair["pipeline_usd"],
        new_business_usd=fair["new_business_usd"],
    )
    moves = movement(deals, q_first, q_last, min(q_next, today))
    m["pipeline_movement_usd"] = {
        "value": {k: _round(v) for k, v in sorted(moves.items())},
        "definition": "Golden quarter, per category: how the pipeline due in the quarter went from "
        "its start to its end. start + created + moved_in + increased - decreased - moved_out - "
        "lost - won = end.",
    }
    return m


def _round(value: float | None) -> float | None:
    return None if value is None else round(float(value), 6)

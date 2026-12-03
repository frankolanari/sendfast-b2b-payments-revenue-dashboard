"""Accuracy test, semantic layer part: dashboard figures against the dbt metrics.

Every metric dbt defines is asked of the semantic layer (MetricFlow) over the accuracy test's
periods and filters, and compared with what the dashboard server returns for the same choice. A
defined metric that is never compared fails the run. Card figures with no comparison are listed:
they rest on the independent recalculation (scripts/accuracy.py) alone.

Output is aggregates only (rule 8). Needs the dashboard server up and `dbt parse` run:

    uv run python scripts/dashboard_checks.py serve -- \\
        uv run python scripts/accuracy_semantic.py --scale 1.0
"""

from __future__ import annotations

import argparse
import os
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CENT = 0.01  # the cards round targets to cents for display
RATIO = 1e-6
EXACT = 1e-9
AS_OF = "2026-10-31"  # fixed (D11)

# metric -> (tolerance, whether "no rows" means zero, as it does for a plain sum)
METRICS: dict[str, tuple[float, bool]] = {
    "won_usd": (CENT, True),
    "weighted_pipeline_usd": (CENT, True),
    "open_pipeline_usd": (CENT, True),
    "past_due_pipeline_usd": (CENT, True),
    "sales_velocity_usd_per_day": (CENT, False),
    "pipeline_coverage_needed": (RATIO, False),
    "forecast_at_start_usd": (CENT, True),
    "open_deals": (EXACT, True),
    "average_won_usd": (CENT, False),
    "forecast_accuracy": (RATIO, False),
    "total_open_pipeline_usd": (CENT, True),
    "forecast_usd": (CENT, True),
    "quarter_end_forecast_usd": (CENT, True),
    "quarter_end_forecast_at_start_usd": (CENT, True),
    "pipeline_created_usd": (CENT, True),
    "lead_to_opp_conversion": (RATIO, False),
    "slippage_rate": (RATIO, False),
    "pipeline_movement_usd": (CENT, True),
    "transactions": (EXACT, False),
    "succeeded_transactions": (EXACT, False),
    "failed_transactions": (EXACT, False),
    "disputes_and_returns": (EXACT, False),
    "failure_rate": (RATIO, False),
    "dispute_return_rate": (RATIO, False),
    "revenue_at_risk_usd": (CENT, True),
    "total_payment_volume_usd": (CENT, True),
    "net_revenue_usd": (CENT, True),
    "platform_mrr_usd": (CENT, True),
    "take_rate": (RATIO, False),
    "activation_days": (EXACT, False),
    "net_revenue_12m_per_account_by_lead_source": (CENT, False),
    "target_usd": (CENT, False),
    "seeded_target_usd": (CENT, False),
    "target_attainment": (RATIO, False),
    "pipeline_coverage": (RATIO, False),
    "win_rate": (RATIO, False),
    "sales_cycle_days": (EXACT, False),
    "net_revenue_retention": (RATIO, False),
    "gross_revenue_retention": (RATIO, False),
    "retention_current_usd": (CENT, True),
    "retention_earlier_usd": (CENT, True),
    "retention_kept_usd": (CENT, True),
    "logo_churn_contract": (RATIO, False),
    "logo_churn_silent": (EXACT, False),
    "stage_probability": (RATIO, False),
    "stage_won_deals": (EXACT, False),
    "stage_closed_deals": (EXACT, False),
}
# Columns that order or identify rows; not figures.
NOT_FIGURES = {"position", "step_order", "stage_rank"}


class Checks:
    def __init__(self) -> None:
        self.compared: Counter[tuple[str, str]] = Counter()
        self.metrics_compared: set[str] = set()
        self.failures: list[tuple[str, str]] = []
        self.skipped: Counter[str] = Counter()
        self._figures: dict[str, set[str]] = defaultdict(set)

    def eq(self, card: str, column: str, metric: str, at: dict, shown: Any, layer: Any) -> None:
        """One dashboard figure against one semantic layer figure."""
        tolerance, blank_is_zero = METRICS[metric]
        self.compared[(card, column)] += 1
        self.metrics_compared.add(metric)
        if blank_is_zero and layer is None:
            layer = 0
        if shown is None or layer is None:
            agree = shown is None and layer is None
        else:
            agree = abs(float(shown) - float(layer)) <= tolerance
        if not agree:
            detail = f"{at}: dashboard {shown}, semantic layer {metric} {layer}"
            self.failures.append((f"{card}.{column}", detail))

    def saw(self, card: str, rows: list[dict[str, Any]]) -> None:
        for row in rows:
            for column, value in row.items():
                number = isinstance(value, (int, float)) and not isinstance(value, bool)
                if number and column not in NOT_FIGURES:
                    self._figures[card].add(column)

    def never_compared(self, defined: list[str]) -> list[str]:
        return sorted(set(defined) - self.metrics_compared)

    def not_compared(self) -> dict[str, list[str]]:
        out = {
            card: sorted(c for c in columns if (card, c) not in self.compared)
            for card, columns in sorted(self._figures.items())
        }
        return {card: columns for card, columns in out.items() if columns}


class Layer:
    """The semantic layer, asked in process (starting `mf` once per question is too slow)."""

    def __init__(self) -> None:
        from dbt_metricflow.cli.cli_configuration import CLIConfiguration

        os.chdir(ROOT / "dbt")
        config = CLIConfiguration()
        config.setup(
            dbt_profiles_path=ROOT / "dbt",
            dbt_project_path=ROOT / "dbt",
            configure_file_logging=False,
        )
        self.engine = config.mf
        self.metrics = [m.name for m in config.semantic_manifest.metrics]
        self._asked: dict[tuple, list[dict[str, Any]]] = {}

    def rows(
        self,
        metrics: list[str],
        f: dict[str, str],
        group: str | tuple[str, ...] | None = None,
        model: str = "deal",
    ) -> list[dict[str, Any]]:
        from metricflow.engine.metricflow_engine import MetricFlowQueryRequest

        # A filter takes one value or several, comma-separated (owner, 2026-12-02).
        def one_of(value: str) -> str:
            return "in (" + ", ".join(f"'{v}'" for v in value.split(",")) + ")"

        where = []
        for key in ("segment", "lead_source"):
            if key in f:
                where.append(f"{{{{ Dimension('{model}__{key}') }}}} {one_of(f[key])}")
        if "owner_id" in f:
            # Deals and targets join on the rep; account figures on the account's owner.
            owner = "Dimension('account__owner_id')" if model == "account" else "Entity('rep')"
            where.append(f"{{{{ {owner} }}}} {one_of(f['owner_id'])}")
        if "corridor" in f:
            where.append(f"{{{{ Dimension('account_day__corridor') }}}} {one_of(f['corridor'])}")
        start, end = (
            datetime.fromisoformat(f[k]) if k in f else None for k in ("date_from", "date_to")
        )
        groups = (group,) if isinstance(group, str) else group
        key = (tuple(metrics), start, end, tuple(where), groups)
        if key not in self._asked:
            result = self.engine.query(
                MetricFlowQueryRequest.create(
                    metric_names=metrics,
                    group_by_names=list(groups) if groups else None,
                    where_constraints=where or None,
                    time_constraint_start=start,
                    time_constraint_end=end,
                )
            )
            table = result.result_df
            self._asked[key] = [dict(zip(table.column_names, r, strict=True)) for r in table.rows]
        return self._asked[key]

    def one(self, metrics: list[str], f: dict[str, str], model: str = "deal") -> dict[str, Any]:
        found = self.rows(metrics, f, model=model)
        return found[0] if found else dict.fromkeys(metrics)

    def by(
        self, metrics: list[str], f: dict[str, str], group: str, model: str = "deal"
    ) -> dict[Any, dict[str, Any]]:
        return {r[group]: r for r in self.rows(metrics, f, group, model)}


# ── One comparison per card ──────────────────────────────────────────────
SALES = ["won_usd", "weighted_pipeline_usd", "forecast_usd", "open_pipeline_usd"]
TARGETS = ["target_usd", "seeded_target_usd", "target_attainment", "pipeline_coverage"]


def has_targets(f: dict) -> bool:
    """Targets are per rep: the cards show none under a segment or lead source filter."""
    return "segment" not in f and "lead_source" not in f


def unedited(row: dict[str, Any]) -> bool:
    """Attainment and coverage are defined on the seeded target; a dashboard edit changes it."""
    target, seeded = row.get("target_usd"), row.get("seeded_target_usd")
    if target is None or seeded is None:
        return target is None and seeded is None
    return abs(float(target) - float(seeded)) < EXACT


def headline(card, layer: Layer, c: Checks, f: dict) -> None:
    name = "sales_headline"
    got = card(name, f)[0]
    sales = layer.one(SALES, f)
    for column, metric in (
        ("won_usd", "won_usd"),
        ("weighted_usd", "weighted_pipeline_usd"),
        ("forecast_usd", "forecast_usd"),
        ("open_usd", "open_pipeline_usd"),
    ):
        c.eq(name, column, metric, f, got[column], sales[metric])
    if not has_targets(f):
        c.skipped["targets under a segment or lead source filter"] += 1
        return
    t = layer.one(TARGETS, f)
    for column in ("target_usd", "seeded_target_usd"):
        c.eq(name, column, column, f, got[column], t[column])
    coverage = t["pipeline_coverage"]
    c.eq(name, "seeded_coverage", "pipeline_coverage", f, got["seeded_coverage"], coverage)
    if unedited(t):
        c.eq(name, "attainment", "target_attainment", f, got["attainment"], t["target_attainment"])
        c.eq(name, "coverage", "pipeline_coverage", f, got["coverage"], coverage)
    else:
        c.skipped["attainment and coverage under an edited target"] += 1


def ratio_window(card, at: dict, prefix: str = "") -> dict[str, str]:
    """The days the card's ratios rest on, as the card itself reports them."""
    got = card("sales_ratios", at)[0]
    return {
        **{k: v for k, v in at.items() if k != "basis_days"},
        "date_from": str(got[f"{prefix}first_day"])[:10],
        "date_to": str(got[f"{prefix}last_day"])[:10],
    }


def ratios(card, layer: Layer, c: Checks, f: dict) -> None:
    for name, column in (("win_rate", "win_rate"), ("sales_cycle", "sales_cycle_days")):
        c.eq(name, column, column, f, card(name, f)[0][column], layer.one([column], f)[column])
    name = "sales_ratios"
    for basis in (None, "90"):
        at = {**f, **({"basis_days": basis} if basis else {})}
        got = card(name, at)[0]
        for prefix in ("", "previous_"):
            found = layer.one(["win_rate", "sales_cycle_days"], ratio_window(card, at, prefix))
            for metric in ("win_rate", "sales_cycle_days"):
                c.eq(name, prefix + metric, metric, at, got[prefix + metric], found[metric])


def by_source(card, layer: Layer, c: Checks, f: dict) -> None:
    name = "win_rate_by_source"
    found = layer.by(["win_rate", "won_usd"], f, "deal__lead_source")
    for row in card(name, f):
        theirs = found.get(row["lead_source"], {})
        at = {**f, "lead_source": row["lead_source"]}
        for column in ("win_rate", "won_usd"):
            c.eq(name, column, column, at, row[column], theirs.get(column))


def month_window(f: dict[str, str], month: str) -> dict[str, str]:
    """The days of a month that the period covers. (MetricFlow's month grouping widens a part
    month to the whole of it, so each month is asked for on its own.)"""
    first = date.fromisoformat(month)
    last = (first + timedelta(days=31)).replace(day=1) - timedelta(days=1)
    return {
        **f,
        "date_from": max(f.get("date_from", month), month),
        "date_to": min(f.get("date_to", str(last)), str(last)),
    }


def by_month(card, layer: Layer, c: Checks, f: dict) -> None:
    name = "forecast_by_month"
    for row in card(name, f):
        month = str(row["month"])[:10]
        window = month_window(f, month)
        at = {**f, "month": month}
        sales = layer.one(["won_usd", "weighted_pipeline_usd"], window)
        c.eq(name, "won_usd", "won_usd", at, row["won_usd"], sales["won_usd"])
        weighted = sales["weighted_pipeline_usd"]
        c.eq(name, "weighted_usd", "weighted_pipeline_usd", at, row["weighted_usd"], weighted)
        if has_targets(f):
            target = layer.one(["target_usd"], window)["target_usd"]
            c.eq(name, "target_usd", "target_usd", at, row["target_usd"], target)


def composition(card, layer: Layer, c: Checks, f: dict) -> None:
    name = "forecast_composition"
    total = layer.one(["forecast_usd"], f)["forecast_usd"]
    parts = card(name, f)
    c.eq(name, "forecast_usd", "forecast_usd", f, parts[0]["forecast_usd"], total)
    metrics = ["open_pipeline_usd", "weighted_pipeline_usd"]
    by_stage = layer.by(metrics, f, "deal__stage")
    won = layer.one(["won_usd"], f)["won_usd"]
    listed: dict[str, float] = defaultdict(float)
    for deal in card("composition_deals", f):
        listed[deal["part"]] += deal["counted_usd"]
    for row in parts:
        part = row["part"]
        at = {**f, "part": part}
        theirs = by_stage.get(part, {})
        for column, metric, value in (
            ("amount_usd", "open_pipeline_usd", theirs.get("open_pipeline_usd")),
            ("value_usd", "weighted_pipeline_usd", theirs.get("weighted_pipeline_usd")),
        ):
            if part == "won":
                metric, value = "won_usd", won
            c.eq(name, column, metric, at, row[column], value)
        # The list behind a part adds up to the part.
        metric = "won_usd" if part == "won" else "weighted_pipeline_usd"
        value = won if part == "won" else theirs.get(metric)
        c.eq("composition_deals", "counted_usd", metric, at, listed.get(part, 0), value)
    # Each stage's chance of winning is today's, whatever the filters: the snapshot of the day
    # after the as-of date.
    today = (date.fromisoformat(AS_OF) + timedelta(days=1)).isoformat()
    rates = layer.by(
        ["stage_probability", "stage_won_deals", "stage_closed_deals"],
        {"date_from": today, "date_to": today},
        "stage_snapshot__stage",
    )
    for row in parts:
        if row["part"] == "won":
            continue
        theirs = rates.get(row["part"], {})
        at = {"snapshot": today, "stage": row["part"]}
        for column, metric in (
            ("probability", "stage_probability"),
            ("rate_won_deals", "stage_won_deals"),
            ("rate_closed_deals", "stage_closed_deals"),
        ):
            c.eq(name, column, metric, at, row[column], theirs.get(metric))


def reps(card, layer: Layer, c: Checks, f: dict, names: dict[str, str]) -> None:
    if not has_targets(f):
        return
    period = layer.by(["won_usd", "forecast_usd"], f, "rep")
    created = layer.by(["pipeline_created_usd"], f, "rep")
    targets = layer.by(["target_usd", "seeded_target_usd", "target_attainment"], f, "rep")
    name = "rep_scorecard"
    for basis in (None, "90"):
        at = {**f, **({"basis_days": basis} if basis else {})}
        ratio = layer.by(["win_rate", "sales_cycle_days"], ratio_window(card, at), "rep")
        for row in card(name, at):
            rep = str(row["rep_id"])
            who = {**at, "rep": rep}
            for column in ("won_usd", "forecast_usd"):
                c.eq(name, column, column, who, row[column], period.get(rep, {}).get(column))
            target = targets.get(rep, {})
            c.eq(name, "target_usd", "target_usd", who, row["target_usd"], target.get("target_usd"))
            if unedited(target):
                attained = target.get("target_attainment")
                c.eq(name, "attainment", "target_attainment", who, row["attainment"], attained)
            else:
                c.skipped["attainment and coverage under an edited target"] += 1
            for column in ("win_rate", "sales_cycle_days"):
                c.eq(name, column, column, who, row[column], ratio.get(rep, {}).get(column))
            made = created.get(rep, {}).get("pipeline_created_usd")
            c.eq(name, "created_usd", "pipeline_created_usd", who, row["created_usd"], made)
    name = "reps_below_target"
    by_name = {names[rep]: rep for rep in targets if rep in names}
    for row in card(name, f):
        rep = by_name.get(row["rep_name"])
        who = {**f, "rep": rep}
        target = targets.get(rep, {}).get("target_usd")
        c.eq(name, "target_usd", "target_usd", who, row["target_usd"], target)
        for column in ("won_usd", "forecast_usd"):
            c.eq(name, column, column, who, row[column], period.get(rep, {}).get(column))


def velocity(card, layer: Layer, c: Checks, f: dict) -> None:
    name = "sales_velocity"
    metrics = ["win_rate", "sales_cycle_days"]
    for basis in (None, "90"):
        at = {**f, **({"basis_days": basis} if basis else {})}
        days = ratio_window(card, at) if basis else f
        groups = {
            "all": {"all": layer.one(metrics, days)},
            "segment": layer.by(metrics, days, "deal__segment"),
            "lead_source": layer.by(metrics, days, "deal__lead_source"),
        }
        for row in card(name, at):
            if row["dimension"] not in groups:
                c.skipped["velocity grouped by rep, team or industry"] += 1
                continue
            theirs = groups[row["dimension"]].get(row["grp"], {})
            who = {**at, row["dimension"]: row["grp"]}
            c.eq(name, "win_rate", "win_rate", who, row["win_rate"], theirs.get("win_rate"))
            cycle = theirs.get("sales_cycle_days")
            c.eq(name, "cycle_days", "sales_cycle_days", who, row["cycle_days"], cycle)


def velocity_pace(card, layer: Layer, c: Checks, f: dict) -> None:
    """Velocity counts today's open deals: the layer answers for windows holding the as-of date."""
    if f.get("date_to", AS_OF) < AS_OF or f.get("date_from", AS_OF) > AS_OF:
        c.skipped["velocity over a period without the as-of date"] += 1
        return
    columns = {
        "velocity_usd_per_day": "sales_velocity_usd_per_day",
        "open_deals": "open_deals",
        "avg_won_usd": "average_won_usd",
    }
    metrics = list(columns.values())
    days = {**f, "date_to": AS_OF}
    groups = {
        "all": {"all": layer.one(metrics, days)},
        "segment": layer.by(metrics, days, "deal__segment"),
        "lead_source": layer.by(metrics, days, "deal__lead_source"),
    }
    for row in card("sales_velocity", f):
        if row["dimension"] in groups:
            theirs = groups[row["dimension"]].get(row["grp"], {})
            who = {**f, row["dimension"]: row["grp"]}
            for column, metric in columns.items():
                shown = row[column]
                c.eq("sales_velocity", column, metric, who, shown, theirs.get(metric))


def needed(card, layer: Layer, c: Checks, f: dict) -> None:
    metric = "pipeline_coverage_needed"
    year = {**only(f, "segment", "lead_source", "owner_id"), "date_from": "2025-11-01"}
    theirs = layer.one([metric], {**year, "date_to": AS_OF})[metric]
    shown = card("sales_headline", f)[0].get("coverage_needed")
    c.eq("sales_headline", "coverage_needed", metric, f, shown, theirs)


def track_record(card, layer: Layer, c: Checks, f: dict) -> None:
    if "segment" in f or "lead_source" in f:
        c.skipped["forecast accuracy under a segment or lead source filter"] += 1
        return
    who = only(f, "owner_id")
    metrics = ["forecast_at_start_usd", "forecast_accuracy"]
    for row in card("forecast_track_record", who):
        start = date.fromisoformat(str(row["quarter_start"])[:10])
        theirs = layer.one(metrics, quarter_window(who, str(start)))
        at = {**who, "quarter": str(start)}
        for column, metric in zip(("forecast_at_start_usd", "accuracy"), metrics, strict=True):
            shown = row.get(column)
            c.eq("forecast_track_record", column, metric, at, shown, theirs[metric])


def quarter_end(card, layer: Layer, c: Checks, who: dict) -> None:
    """The quarter-end forecast today, part by part, and as made at each past quarter's start."""
    model = "quarter_forecast"
    metric = "quarter_end_forecast_usd"
    found = card("quarter_forecast", who)
    window = quarter_window(who, str(found[0]["quarter_start"])[:10])
    total = layer.one([metric], window, model)[metric]
    c.eq("quarter_forecast", "forecast_usd", metric, who, found[0]["forecast_usd"], total)
    parts = layer.by([metric], window, f"{model}__part", model)
    for row in found:
        at = {**who, "part": row["part"]}
        theirs = parts.get(row["part"], {}).get(metric)
        c.eq("quarter_forecast", "value_usd", metric, at, row["value_usd"], theirs)
    metric = "quarter_end_forecast_at_start_usd"
    for row in card("forecast_track_record", who):
        quarter = str(row["quarter_start"])[:10]
        if row["quarter_forecast_usd"] is None:
            continue  # the first quarter has no earlier quarter to learn from
        theirs = layer.one([metric], quarter_window(who, quarter), model)[metric]
        at = {**who, "quarter": quarter}
        shown = row["quarter_forecast_usd"]
        c.eq("forecast_track_record", "quarter_forecast_usd", metric, at, shown, theirs)


def pipeline(card, layer: Layer, c: Checks, f: dict) -> None:
    metric = "pipeline_created_usd"
    shown = card("pipeline_created", f)[0][metric]
    c.eq("pipeline_created", metric, metric, f, shown, layer.one([metric], f)[metric])
    # Month by month and source by source (each month over the days the period covers).
    for row in card("pipeline_by_month", f):
        month = str(row["month"])[:10]
        window = {**month_window(f, month), "lead_source": row["lead_source"]}
        at = {**f, "month": month, "lead_source": row["lead_source"]}
        theirs = layer.one([metric], window)[metric]
        c.eq("pipeline_by_month", metric, metric, at, row[metric], theirs)
    metric = "lead_to_opp_conversion"
    shown = card("lead_conversion", f)[0]["conversion_rate"]
    theirs = layer.one([metric], f, "lead")[metric]
    c.eq("lead_conversion", "conversion_rate", metric, f, shown, theirs)
    by_lead = {k: v for k, v in f.items() if k.startswith("date_") or k == "lead_source"}
    found = layer.by([metric], by_lead, "lead__lead_source", "lead")
    for row in card("lead_conversion_by_source", by_lead):
        theirs = found.get(row["lead_source"], {}).get(metric)
        at = {**by_lead, "lead_source": row["lead_source"]}
        shown = row["conversion_rate"]
        c.eq("lead_conversion_by_source", "conversion_rate", metric, at, shown, theirs)


def quarter_window(f: dict[str, str], quarter: str) -> dict[str, str]:
    """The filters over one whole quarter (quarterly figures are dated by its first day)."""
    first = date.fromisoformat(quarter)
    following = (first + timedelta(days=95)).replace(day=1)
    who = {k: v for k, v in f.items() if not k.startswith("date_")}
    return {**who, "date_from": quarter, "date_to": str(following - timedelta(days=1))}


def quarterly(card, layer: Layer, c: Checks, f: dict) -> None:
    metric = "slippage_rate"
    for row in card("slippage_by_quarter", f):
        quarter = str(row["quarter_start"])[:10]
        theirs = layer.one([metric], quarter_window(f, quarter), "deal_quarter")[metric]
        at = {**f, "quarter": quarter}
        c.eq("slippage_by_quarter", metric, metric, at, row[metric], theirs)
    metric = "pipeline_movement_usd"
    if "date_from" not in f:
        return
    start = date.fromisoformat(f["date_from"])
    quarter = str(date(start.year, (start.month - 1) // 3 * 3 + 1, 1))
    window = quarter_window(f, quarter)
    params = {k: v for k, v in f.items() if not k.startswith("date_")}
    params["quarter_start"] = quarter
    found = layer.by([metric], window, "movement__category", "movement")
    for row in card("pipeline_movement", params):
        theirs = found.get(row["category"], {}).get(metric) or 0
        # The card shows moves out of the quarter as negative amounts.
        shown = None if row["amount_usd"] is None else abs(row["amount_usd"])
        at = {**params, "category": row["category"]}
        c.eq("pipeline_movement", "amount_usd", metric, at, shown, abs(theirs))


def open_totals(card, layer: Layer, c: Checks, f: dict) -> None:
    """The open total and its past-close-date part, on both pages that show them."""
    metrics = ["total_open_pipeline_usd", "past_due_pipeline_usd"]
    theirs = layer.one(metrics, f)
    first = card("pipeline_by_stage", f)[0]
    for column, metric in zip(("total_open_usd", "past_due_usd"), metrics, strict=True):
        c.eq("pipeline_by_stage", column, metric, f, first.get(column), theirs[metric])
    # The Pipeline page's tile takes no period: everything open today.
    who = {k: v for k, v in f.items() if not k.startswith("date_")}
    theirs = layer.one(metrics, who)
    got = card("open_pipeline", who)[0]
    columns = ("open_pipeline_usd", "past_due_pipeline_usd")
    for column, metric in zip(columns, metrics, strict=True):
        c.eq("open_pipeline", column, metric, who, got.get(column), theirs[metric])


def stages(card, layer: Layer, c: Checks, f: dict) -> None:
    metrics = ["open_pipeline_usd", "weighted_pipeline_usd"]
    columns = list(zip(("open_usd", "weighted_usd"), metrics, strict=True))
    found = layer.by(metrics, f, "deal__stage")
    for row in card("pipeline_by_stage", f):
        theirs = found.get(row["stage"], {})
        at = {**f, "stage": row["stage"]}
        for column, metric in columns:
            c.eq("pipeline_by_stage", column, metric, at, row[column], theirs.get(metric))
    # By close month: the card takes no period.
    who = {k: v for k, v in f.items() if not k.startswith("date_")}
    months: dict[str, dict] = {}
    for row in card("stage_by_close_month", who):
        month = str(row["month"])[:10]
        if month not in months:
            months[month] = layer.by(metrics, month_window(who, month), "deal__stage")
        theirs = months[month].get(row["stage"], {})
        at = {**who, "month": month, "stage": row["stage"]}
        for column, metric in columns:
            c.eq("stage_by_close_month", column, metric, at, row[column], theirs.get(metric))


def only(f: dict[str, str], *keys: str) -> dict[str, str]:
    """The filters a card accepts: the layer must be asked the same question."""
    return {k: v for k, v in f.items() if k in keys}


PAYMENT = ("date_from", "date_to", "segment", "owner_id", "corridor")


def payments(card, layer: Layer, c: Checks, f: dict) -> None:
    for corridor in (None, "USD-NGN"):
        who = {**only(f, *PAYMENT), **({"corridor": corridor} if corridor else {})}
        parts = [
            "failure_rate", "transactions", "failed_transactions",
            "dispute_return_rate", "succeeded_transactions", "disputes_and_returns",
        ]  # fmt: skip
        whole = layer.one(parts, who, "account")
        for slug, column, metric in (
            ("failure_rate", "failure_rate", "failure_rate"),
            ("dispute_return_rate", "dispute_return_rate", "dispute_return_rate"),
        ):
            c.eq(slug, column, metric, who, card(slug, who)[0][column], whole[metric])
        cells = layer.rows(
            ["failure_rate", "transactions", "failed_transactions"],
            who,
            ("account_day__corridor", "account_day__rail"),
            "account",
        )
        found = {(r["account_day__corridor"], r["account_day__rail"]): r for r in cells}
        for row in card("corridor_rail_failures", who):
            theirs = found.get((row["corridor"], row["rail"]), {})
            at = {**who, "cell": (row["corridor"], row["rail"])}
            for column, metric in (
                ("failure_rate", "failure_rate"),
                ("transactions", "transactions"),
                ("failed", "failed_transactions"),
            ):
                c.eq("corridor_rail_failures", column, metric, at, row[column], theirs.get(metric))
        if corridor:
            continue  # month by month is asked once; the corridor filter is covered above
        months: dict[str, dict] = {}
        for row in card("failure_rate_by_corridor", who):
            month = str(row["month"])[:10]
            if month not in months:
                months[month] = layer.by(
                    ["failure_rate", "transactions", "failed_transactions"],
                    month_window(who, month),
                    "account_day__corridor",
                    "account",
                )
            theirs = months[month].get(row["corridor"], {})
            at = {**who, "month": month, "corridor": row["corridor"]}
            for column, metric in (
                ("failure_rate", "failure_rate"),
                ("transactions", "transactions"),
                ("failed", "failed_transactions"),
            ):
                c.eq("failure_rate_by_corridor", column, metric, at, row[column],
                     theirs.get(metric))  # fmt: skip
        for row in card("dispute_rate_by_month", who):
            month = str(row["month"])[:10]
            theirs = layer.one(
                ["dispute_return_rate", "succeeded_transactions", "disputes_and_returns"],
                month_window(who, month),
                "account",
            )
            at = {**who, "month": month}
            name = "dispute_rate_by_month"
            c.eq(name, "dispute_return_rate", "dispute_return_rate", at,
                 row["dispute_return_rate"], theirs["dispute_return_rate"])  # fmt: skip
            c.eq(name, "succeeded", "succeeded_transactions", at, row["succeeded"],
                 theirs["succeeded_transactions"])  # fmt: skip
            both = row["disputes"] + row["returns"]
            c.eq(name, "disputes + returns", "disputes_and_returns", at, both,
                 theirs["disputes_and_returns"])  # fmt: skip


def at_risk(card, layer: Layer, c: Checks, f: dict) -> None:
    """Health figures are the status in the month of the period's last day."""
    if "date_to" not in f:
        return
    who = only(f, "date_to", "segment", "owner_id")
    month = f["date_to"][:8] + "01"
    window = month_window(only(f, "segment", "owner_id"), month)
    metric = "revenue_at_risk_usd"
    whole = layer.one([metric], window, "account")[metric]
    c.eq("revenue_at_risk", metric, metric, who, card("revenue_at_risk", who)[0][metric], whole)
    by_owner = layer.by([metric], window, "account__owner_id", "account")
    for row in card("revenue_at_risk_by_rep", who):
        theirs = by_owner.get(row["owner_id"], {}).get(metric)
        at = {**who, "rep": row["owner_id"]}
        c.eq("revenue_at_risk_by_rep", metric, metric, at, row[metric], theirs)
    by_account = layer.by([metric], window, "account", "account")
    for row in card("accounts_at_risk", who):
        theirs = by_account.get(row["account_id"], {}).get(metric)
        at = {**who, "account": "one at risk"}
        c.eq("accounts_at_risk", metric, metric, at, row[metric], theirs)


def whole_months(f: dict[str, str]) -> dict[str, str]:
    """Revenue is monthly: a period covers the whole of every month it touches."""
    out = dict(f)
    if "date_from" in f:
        out["date_from"] = f["date_from"][:8] + "01"
    if "date_to" in f:
        first = date.fromisoformat(f["date_to"][:8] + "01")
        out["date_to"] = str((first + timedelta(days=31)).replace(day=1) - timedelta(days=1))
    return out


REVENUE = ("date_from", "date_to", "segment", "lead_source")


def revenue(card, layer: Layer, c: Checks, f: dict) -> None:
    who = only(f, *REVENUE)
    months = whole_months(who)
    plain = only(who, "segment", "lead_source")

    def one(metric: str, at: dict) -> Any:
        return layer.one([metric], at, "account")[metric]

    def same(slug: str, column: str, metric: str, at: dict, shown: Any, window: dict) -> None:
        c.eq(slug, column, metric, at, shown, one(metric, window))

    for slug, column, metric, window in (
        ("net_revenue", "net_revenue_usd", "net_revenue_usd", months),
        ("total_payment_volume", "total_payment_volume_usd", "total_payment_volume_usd", who),
        ("take_rate", "take_rate", "take_rate", months),
        ("activation_days", "activation_days", "activation_days", who),
    ):
        same(slug, column, metric, who, card(slug, who)[0][column], window)
    if "date_to" in who:
        month = month_window(plain, who["date_to"][:8] + "01")
        shown = card("platform_mrr", who)[0]["platform_mrr_usd"]
        same("platform_mrr", "platform_mrr_usd", "platform_mrr_usd", who, shown, month)
    by_month: dict[str, float] = defaultdict(float)
    for row in card("revenue_by_month", who):
        by_month[str(row["month"])[:10]] += row["amount_usd"]
    for month, shown in by_month.items():
        window = month_window(plain, month)
        at = {**who, "month": month}
        same("revenue_by_month", "amount_usd", "net_revenue_usd", at, shown, window)
    if "date_from" in who and "date_to" in who:
        steps = {r["step"]: r for r in card("revenue_bridge_period", who)}
        before = (date.fromisoformat(months["date_from"]) - timedelta(days=1)).replace(day=1)
        for step, month in (("start", str(before)), ("end", who["date_to"][:8] + "01")):
            at = {**who, "step": step}
            shown = steps[step]["amount_usd"]
            window = month_window(plain, month)
            same("revenue_bridge_period", "amount_usd", "net_revenue_usd", at, shown, window)
    if "date_to" in who:
        month = month_window(plain, who["date_to"][:8] + "01")
        for slug, column, metric in (
            ("nrr", "nrr", "net_revenue_retention"),
            ("grr", "grr", "gross_revenue_retention"),
        ):
            same(slug, column, metric, who, card(slug, who)[0][column], month)
    metric = "net_revenue_12m_per_account_by_lead_source"
    found = layer.by([metric], plain, "account__lead_source", "account")
    for row in card("revenue_first_12m_by_source", plain):
        theirs = found.get(row["lead_source"], {}).get(metric)
        at = {**plain, "lead_source": row["lead_source"]}
        column = "median_net_revenue_first_12m_usd"
        c.eq("revenue_first_12m_by_source", column, metric, at, row[column], theirs)
    owned = whole_months(only(f, "date_from", "date_to", "segment", "owner_id"))
    asked = only(f, "date_from", "date_to", "segment", "owner_id")
    by_account = layer.by(["net_revenue_usd"], owned, "account", "account")
    for row in card("top_accounts", asked):
        theirs = by_account.get(row["account_id"], {}).get("net_revenue_usd")
        at = {**asked, "account": "one of the top ten"}
        c.eq("top_accounts", "net_revenue_usd", "net_revenue_usd", at,
             row["net_revenue_usd"], theirs)  # fmt: skip


# Metrics no dashboard card shows: the semantic layer is held to the metric's golden query, which
# the golden check holds to the independent answer key.
CARDLESS = ["logo_churn_contract", "logo_churn_silent"]


def cardless(layer: Layer, c: Checks) -> None:
    import golden_check as golden

    spec = golden.load_spec()
    params = {k: str(v) for k, v in spec["periods"].items()}
    entries = {m["name"]: m for m in spec["metrics"]}
    with golden.connect() as conn, conn.cursor() as cur:
        for name in CARDLESS:
            cur.execute(entries[name]["golden"]["query"], params)
            columns = [d.name for d in cur.description]
            shown = cur.fetchone()[columns.index("value")]
            c.eq(
                "golden query", "value", name, {"metric": name}, shown, layer.one([name], {})[name]
            )


# The sums behind NRR and GRR have no card. Their golden month is recalculated here straight from
# dim_accounts and fct_revenue_monthly, without the retention mart, and held against the layer.
RETENTION_PARTS = """
with base as (
    select account_id from analytics.dim_accounts
    where is_customer and not is_excluded and live_date <= %(prior_month_end)s
),
revenue as (
    select
        base.account_id,
        coalesce(sum(r.net_revenue_usd) filter (where r.revenue_month = %(golden_month_start)s), 0) as now_usd,
        coalesce(sum(r.net_revenue_usd) filter (where r.revenue_month = %(prior_month_start)s), 0) as then_usd
    from base left join analytics.fct_revenue_monthly as r on base.account_id = r.account_id
    group by base.account_id
)
select sum(now_usd), sum(then_usd), sum(least(now_usd, then_usd)) from revenue
"""  # noqa: E501


def retention_parts(layer: Layer, c: Checks) -> None:
    import golden_check as golden

    spec = golden.load_spec()
    params = {k: str(v) for k, v in spec["periods"].items()}
    with golden.connect() as conn, conn.cursor() as cur:
        cur.execute(RETENTION_PARTS, params)
        now, then, kept = cur.fetchone()
    month = month_window({}, params["golden_month_start"])
    found = layer.one(
        ["retention_current_usd", "retention_earlier_usd", "retention_kept_usd"], month
    )
    for metric, shown in (
        ("retention_current_usd", now),
        ("retention_earlier_usd", then),
        ("retention_kept_usd", kept),
    ):
        c.eq("recalculated from marts", metric, metric, month, shown, found[metric])


def accounts(card, layer: Layer, c: Checks, periods: list[dict[str, str]]) -> None:
    """Account 360's period totals, for the accounts a reader is likely to open."""
    top = card("top_accounts", {})[:3]
    risky = card("accounts_at_risk", {"date_to": "2026-10-31"})[:2]
    ids = sorted({str(r["account_id"]) for r in [*top, *risky]})
    for period in periods:
        revenue_by = layer.by(["net_revenue_usd"], whole_months(period), "account", "account")
        volume_by = layer.by(["total_payment_volume_usd"], period, "account", "account")
        for account in ids:
            f = {**period, "account_id": account}
            for slug, column, metric, found in (
                ("account_revenue", "period_net_revenue_usd", "net_revenue_usd", revenue_by),
                ("account_volume", "period_volume_usd", "total_payment_volume_usd", volume_by),
            ):
                rows = card(slug, f)
                if rows:
                    theirs = found.get(account, {}).get(metric)
                    c.eq(slug, column, metric, f, rows[0][column], theirs)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--scale", type=float, default=1.0, help="the scale of the loaded data")
    args = ap.parse_args(argv)

    import accuracy as acc

    whos = acc.who_filters(acc.Truth(args.scale))
    asked: dict[str, list] = {}

    def card(slug: str, params: dict[str, str]) -> list[dict[str, Any]]:
        key = f"{slug} {sorted(params.items())}"
        if key not in asked:
            asked[key] = acc.rows(slug, params)
        return asked[key]

    c = Checks()
    names = {str(r["rep_id"]): r["rep_name"] for r in card("filter_reps", {})}
    # Every card once, so that the figures without a comparison can be listed.
    sample = {
        "date_from": "2025-11-01",
        "date_to": "2026-10-31",
        "quarter_start": "2026-10-01",
        "account_id": str(next(iter(card("filter_accounts", {})[0].values()))),
    }
    for path in sorted((acc.mc.QUERY_DIR / "cards").glob("*.sql")):
        c.saw(path.stem, card(path.stem, sample))

    layer = Layer()
    for period in acc.PERIODS:
        for who in whos:
            f = {**period, **who}
            for check in (headline, ratios, by_source, by_month, composition, velocity):
                check(card, layer, c, f)
            for check in (pipeline, quarterly, stages, open_totals, payments, at_risk, revenue):
                check(card, layer, c, f)
            for check in (velocity_pace, needed, track_record):
                check(card, layer, c, f)
            reps(card, layer, c, f, names)

    for who in whos:
        quarter_end(card, layer, c, who)
    accounts(card, layer, c, acc.PERIODS)
    cardless(layer, c)
    retention_parts(layer, c)

    total = sum(c.compared.values())
    print(f"Semantic layer, scale {args.scale:g}: {len(acc.PERIODS)} periods x {len(whos)} filters")
    for what, times in sorted(c.skipped.items()):
        print(f"  not asked: {what} ({times} times)")
    print("\nCard figures with no semantic layer comparison (independent recalculation only):")
    for slug, columns in c.not_compared().items():
        print(f"  {slug}: {', '.join(columns)}")
    unproven = c.never_compared(layer.metrics)
    if unproven:
        print(f"\nFAIL  metrics defined in dbt but never compared: {', '.join(unproven)}")
    if c.failures:
        by_figure: dict[str, list[str]] = defaultdict(list)
        for figure, detail in c.failures:
            by_figure[figure].append(detail)
        print(f"\n{len(c.failures):,} of {total:,} comparisons DISAGREE:")
        for figure, found in sorted(by_figure.items()):
            print(f"FAIL  {figure}: {len(found)} cases, e.g. {found[0]}")
    if c.failures or unproven:
        return 1
    cards = len({card_name for card_name, _ in c.compared})
    print(
        f"\nPASS  {total:,} dashboard figures agree with the semantic layer "
        f"({len(c.metrics_compared)} metrics, {cards} cards)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

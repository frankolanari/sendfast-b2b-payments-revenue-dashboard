"""Gate 7B: the Overview's figures agree with each other. Aggregates and names only (rule 8).

    uv run python scripts/dashboard_checks.py serve -- uv run python scripts/overview_check.py

For several periods and filters, asks the dashboard server for the cards and checks that the
trend, the composition, the coverage and the stage chart all reconcile with the headline card.
"""

from __future__ import annotations

import sys
from typing import Any

from golden_check import dashboard_url, query_card

CENT = 0.011
CASES = [
    {"date_from": "2026-10-01", "date_to": "2026-12-31"},
    {"date_from": "2026-07-01", "date_to": "2026-09-30"},
    {"date_from": "2026-10-15", "date_to": "2026-10-21"},
    {"date_from": "2025-11-01", "date_to": "2026-10-31"},
    {"date_from": "2026-10-01", "date_to": "2026-12-31", "segment": "smb"},
    {"date_from": "2026-10-01", "date_to": "2026-12-31", "owner_id": "70000010"},
    {},
]


def rows(slug: str, params: dict[str, str]) -> list[dict[str, Any]]:
    out = query_card(dashboard_url(), slug, params)
    names = [c["name"] for c in out["columns"]]
    return [dict(zip(names, r, strict=True)) for r in out["rows"]]


def same(a: Any, b: Any) -> bool:
    return abs(float(a or 0) - float(b or 0)) <= CENT


def main() -> int:
    failures = 0
    for params in CASES:
        head = rows("sales_headline", params)[0]
        trend = rows("bookings_trend", params)
        parts = rows("forecast_composition", params)
        stages = rows("pipeline_by_stage", params)
        projected = [r for r in trend if r["forecast_usd"] is not None]
        actual = [r for r in trend if r["actual_usd"] is not None]
        checks = {
            "parts add up to the forecast": same(
                sum(r["value_usd"] for r in parts), head["forecast_usd"]
            ),
            "won part equals won": same(parts[0]["value_usd"], head["won_usd"]),
            "stages add up to open pipeline": same(
                sum(r["open_usd"] for r in stages), head["open_usd"]
            ),
            "stage deals add up": sum(r["deals"] for r in stages) == head["open_deals"],
            "trend ends at won": not actual or same(actual[-1]["actual_usd"], head["won_usd"]),
            "trend ends at the forecast": not projected
            or same(projected[-1]["forecast_usd"], head["forecast_usd"]),
        }
        if trend and head["target_usd"] is not None:
            # The trend's running target is the headline's, unless the period outruns the targets.
            checks["trend ends at the target"] = same(trend[-1]["target_usd"], head["target_usd"])
        if head["target_usd"] is not None:
            left = head["remaining_usd"]
            checks["coverage splits the open pipeline"] = same(
                head["excess_usd"] - head["shortfall_usd"], head["open_usd"] - left
            )
        for name, ok in checks.items():
            if not ok:
                failures += 1
                print(f"FAIL  {params}: {name}")
        print(f"{'PASS' if all(checks.values()) else 'FAIL'}  {len(checks)} checks  {params}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

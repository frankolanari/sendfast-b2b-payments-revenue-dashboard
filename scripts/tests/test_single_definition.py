"""Shared calculations are written once, in the marts layer (PLAN.md D7).

Each rule below lives in a mart column or in a function from
dbt/macros/metric_functions.sql. Dashboard queries and models use that, so a rule can't be
changed in one place only.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SOURCES = [*ROOT.glob("queries/cards/*.sql"), *ROOT.glob("dbt/models/marts/*.sql")]

# Where a row-level rule is defined, so its pattern is allowed there.
HOME = {
    "win rate scoring": "dbt/models/marts/fct_opportunities.sql",
    "slippage scoring": "dbt/models/marts/fct_deal_quarters.sql",
}

# rule -> (a pattern that rewrites it by hand, where it lives instead)
RULES = {
    "win rate scoring": (r"is_won then 1\.0", "column win_value"),
    "sales cycle of won deals": (
        r"order by (\w+\.)?sales_cycle_days",
        "column won_cycle_days",
    ),
    "won deal amount": (
        r"amount_usd\)\s*filter \(where [^)]*(is_won|outcome = 'won')",
        "column won_amount_usd",
    ),
    "open pipeline due": (r"amount_usd\)\s*filter \(where [^)]*is_due", "column due_usd"),
    "lead conversion scoring": (r"is_converted then 1\.0", "column converted_value"),
    "slippage scoring": (r"is_slipped then 1\.0", "column slip_value"),
    "left to win": (
        r"greatest\((\w+\.)?(seeded_)?target_usd - ",
        "analytics.left_to_win / analytics.coverage",
    ),
    "attainment": (r"/ nullif\((\w+\.)?(seeded_)?target_usd, 0\)", "analytics.attainment"),
    "sales velocity": (r"\*\s*(\w+\.)?win_rate\b", "analytics.sales_velocity"),
    "failure rate": (r"failed_count\)?\s*\* 1\.0", "analytics.failure_rate"),
    "dispute rate": (r"(returns_opened|disputes_opened)\)?\s*\* 1\.0", "analytics.dispute_rate"),
    "ratio basis window": (r"regexp_replace\(\{\{basis_days\}\}", "analytics.basis_first_day"),
}


def code(path: Path) -> str:
    lines = path.read_text(encoding="utf-8").splitlines()
    return "\n".join(line for line in lines if not line.lstrip().startswith("--"))


def test_there_are_sources_to_check():
    assert len(SOURCES) > 60


@pytest.mark.parametrize("rule", RULES)
def test_rule_is_not_rewritten_by_hand(rule):
    pattern, home = RULES[rule]
    found = [
        str(path.relative_to(ROOT))
        for path in SOURCES
        if str(path.relative_to(ROOT)) != HOME.get(rule)
        and re.search(pattern, code(path), re.IGNORECASE)
    ]
    assert not found, f"{rule} belongs in {home}; rewritten in {found}"

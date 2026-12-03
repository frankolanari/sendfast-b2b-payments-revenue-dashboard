"""The rules for comparing dashboard figures with the semantic layer."""

from __future__ import annotations

import accuracy_semantic as sem
import pytest


def run(metric, card, layer):
    checks = sem.Checks()
    checks.eq("card", "column", metric, {}, card, layer)
    return checks


@pytest.mark.parametrize("metric", sorted(sem.METRICS))
def test_equal_figures_pass_and_are_counted(metric):
    checks = run(metric, 2.0, 2.0)
    assert checks.failures == [] and checks.compared[("card", "column")] == 1
    assert checks.metrics_compared == {metric}


def test_a_sum_with_no_rows_reads_as_zero():
    assert run("won_usd", 0, None).failures == []
    assert run("won_usd", 5, None).failures


@pytest.mark.parametrize("metric", ["win_rate", "sales_cycle_days", "target_usd"])
def test_other_metrics_do_not_turn_blank_into_zero(metric):
    assert run(metric, 0, None).failures
    assert run(metric, None, 0).failures
    assert run(metric, None, None).failures == []


def test_money_agrees_to_a_cent_and_no_further():
    assert run("target_usd", 4139.78, 4139.784946).failures == []
    assert run("target_usd", 4139.78, 4139.80).failures


def test_ratios_and_days_are_held_tighter_than_money():
    assert run("win_rate", 0.5, 0.5000005).failures == []
    assert run("win_rate", 0.5, 0.505).failures
    assert run("sales_cycle_days", 40, 40.005).failures


def test_a_failure_names_the_card_column_metric_and_filters():
    checks = sem.Checks()
    checks.eq("sales_headline", "won_usd", "won_usd", {"segment": "smb"}, 1, 2)
    figure, detail = checks.failures[0]
    assert figure == "sales_headline.won_usd" and "won_usd" in detail and "smb" in detail


def test_a_defined_metric_nobody_compared_is_reported():
    checks = run("won_usd", 1, 1)
    assert checks.never_compared(["won_usd", "win_rate"]) == ["win_rate"]


def test_figures_without_a_comparison_are_listed_but_not_ids_text_or_flags():
    checks = sem.Checks()
    checks.saw(
        "card",
        [
            {"rep_id": "7", "name": "A", "is_met": True, "won_usd": 1, "deals": None},
            {"rep_id": "8", "name": "B", "is_met": False, "won_usd": 2, "deals": 3},
        ],
    )
    checks.eq("card", "won_usd", "won_usd", {}, 1, 1)
    assert checks.not_compared() == {"card": ["deals"]}


@pytest.mark.parametrize(
    ("period", "expected"),
    [
        ({}, ("2026-10-01", "2026-10-31")),
        ({"date_from": "2026-10-15", "date_to": "2026-10-21"}, ("2026-10-15", "2026-10-21")),
        ({"date_from": "2026-08-07", "date_to": "2026-11-18"}, ("2026-10-01", "2026-10-31")),
        ({"date_from": "2026-08-07", "date_to": "2026-10-05"}, ("2026-10-01", "2026-10-05")),
    ],
)
def test_a_month_is_asked_for_over_the_days_the_period_covers(period, expected):
    # Grouping by month would widen a part month to the whole of it.
    got = sem.month_window(period, "2026-10-01")
    assert (got["date_from"], got["date_to"]) == expected


def test_a_month_window_keeps_the_other_filters():
    assert sem.month_window({"owner_id": "7"}, "2026-02-01") == {
        "owner_id": "7",
        "date_from": "2026-02-01",
        "date_to": "2026-02-28",
    }

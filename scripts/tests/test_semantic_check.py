"""The metric dictionary and the dbt metrics must agree (PLAN.md D7)."""

from __future__ import annotations

import semantic_check as sc

SPEC = {
    "metrics": [
        {"name": "won_usd", "label": "Won", "definition": "Sum of won\namounts."},
        {
            "name": "win_rate",
            "label": "Win rate",
            "definition": "Won / closed.",
            "semantic_layer_gap": "Needs a closed-deal mart column first.",
        },
    ]
}


def metric(name, label=None, description=None, meta=None):
    return {
        "name": name,
        "label": label,
        "description": description,
        "config": {"meta": meta or {}},
    }


WON = metric("won_usd", "Won", "Sum of won amounts.")


def test_a_matching_metric_passes_whitespace_aside():
    assert sc.problems(SPEC, [WON]) == []


def test_a_different_label_fails():
    found = sc.problems(SPEC, [{**WON, "label": "Bookings"}])
    assert len(found) == 1 and "won_usd" in found[0] and "label" in found[0]


def test_a_different_or_missing_description_fails():
    for text in ("Sum of all amounts.", None):
        found = sc.problems(SPEC, [{**WON, "description": text}])
        assert len(found) == 1 and "definition" in found[0]


def test_a_metric_in_neither_place_fails_unless_marked_supporting():
    found = sc.problems(SPEC, [WON, metric("open_pipeline_usd")])
    assert len(found) == 1 and "open_pipeline_usd" in found[0]
    assert sc.problems(SPEC, [WON, metric("open_pipeline_usd", meta={"supporting": True})]) == []


def test_marking_a_dictionary_metric_supporting_does_not_excuse_a_difference():
    wrong = metric("won_usd", "Won", "Something else.", meta={"supporting": True})
    assert sc.problems(SPEC, [wrong])


def test_no_dbt_metrics_at_all_fails():
    assert sc.problems(SPEC, [])


def test_coverage_lists_undefined_and_supporting_metrics():
    dbt = [WON, metric("open_pipeline_usd", meta={"supporting": True})]
    assert sc.coverage(SPEC, dbt) == (["win_rate"], ["open_pipeline_usd"])


def test_a_dictionary_metric_dbt_does_not_define_needs_a_written_reason():
    no_reason = {"metrics": [{"name": "win_rate", "label": "Win rate", "definition": "x"}]}
    found = sc.problems(no_reason, [WON])
    assert any("win_rate" in f and "semantic_layer_gap" in f for f in found)
    # with a reason (as SPEC has) it passes
    assert sc.problems(SPEC, [WON]) == []


def test_a_reason_left_on_a_metric_dbt_now_defines_fails():
    found = sc.problems(SPEC, [WON, metric("win_rate", "Win rate", "Won / closed.")])
    assert len(found) == 1 and "remove" in found[0]

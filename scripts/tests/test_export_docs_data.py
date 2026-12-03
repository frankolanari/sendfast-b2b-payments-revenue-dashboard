"""The Docs page data refuses to be generated from undocumented columns."""

from __future__ import annotations

import export_docs_data as docs
import pytest


def node(layer: str, *columns: dict) -> dict:
    return {"layer": layer, "columns": list(columns)}


def col(name: str, description: str = "A column.", type_: str | None = "text") -> dict:
    return {"name": name, "description": description, "type": type_}


def test_a_fully_documented_model_passes():
    docs.verify({"fct_a": node("mart", col("a"), col("b"))}, against_db=False)


def test_a_column_without_a_description_fails():
    with pytest.raises(SystemExit, match=r"fct_a\.b has no description"):
        docs.verify({"fct_a": node("mart", col("a"), col("b", description=""))}, against_db=False)


def test_a_column_without_a_type_fails():
    with pytest.raises(SystemExit, match=r"fct_a\.b has no data_type"):
        docs.verify({"fct_a": node("mart", col("a"), col("b", type_=None))}, against_db=False)


def test_staging_comes_from_the_contract_and_is_not_held_to_the_dbt_rule():
    docs.verify({"stg_x": node("staging", col("a", description=""))}, against_db=False)


def test_edge_cases_written_with_an_unquoted_colon_are_kept_as_text():
    data = docs.build()
    for metric in data["metrics"]:
        assert all(isinstance(e, str) for e in metric["edgeCases"]), metric["name"]


def test_every_metric_names_a_page_the_dashboard_has():
    data = docs.build()
    assert data["metricPages"], "no pages"
    for metric in data["metrics"]:
        assert metric["page"] in data["metricPages"], metric["name"]


def test_every_metric_has_a_formula_and_ratios_show_their_parts():
    data = docs.build()
    by_name = {m["name"]: m for m in data["metrics"]}
    # A metric is either in the dbt semantic layer (a formula) or says in writing why not.
    for m in data["metrics"]:
        assert bool(m["formula"]) != bool(m["semanticGap"]), m["name"]
    with_formula = [m for m in data["metrics"] if m["formula"]]
    assert len(with_formula) >= 20
    assert all(m["formula"]["expression"] for m in with_formula)
    rate = by_name["failure_rate"]["formula"]
    assert rate["expression"] == "failed_transactions / transactions"
    assert {p["name"] for p in rate["parts"]} == {"failed_transactions", "transactions"}
    assert by_name["forecast_usd"]["formula"]["parts"], "a derived metric lists what it is made of"

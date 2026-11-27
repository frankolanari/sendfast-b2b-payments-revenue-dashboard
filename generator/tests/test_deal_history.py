"""Deal change history and seeded targets (Stage 7B)."""

from __future__ import annotations

from pathlib import Path

import pytest
import yaml
from sendfast_gen.__main__ import load_config
from sendfast_gen.world import ARCHIVED_REP, build_world, opt

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="module")
def cfg():
    return load_config(0.1)


@pytest.fixture(scope="module")
def world(cfg):
    return build_world(cfg)


def field(world, name):
    h = world.deal_history
    return h[h["field"] == name].sort_values(["opp_id", "changed_at"], kind="stable")


def test_last_close_date_is_the_deals_current_close_date(world):
    last = field(world, "close_date").groupby("opp_id")["close_date"].last()
    current = world.opps.set_index("opp_id")["observed_close_date"]
    assert last.to_dict() == current.to_dict()


def test_last_amount_is_the_deals_current_amount(world):
    last = field(world, "amount").groupby("opp_id")["amount_usd"].last()
    current = world.opps.set_index("opp_id")["amount_usd"].dropna()
    assert last.to_dict() == current.to_dict()


def test_first_value_of_each_field_is_dated_at_creation(world):
    created = world.opps.set_index("opp_id")["created_at"]
    for name in ("amount", "close_date"):
        first = field(world, name).groupby("opp_id")["changed_at"].first()
        assert (first == created.loc[first.index]).all()


def test_change_times_are_unique_and_never_after_the_as_of_date(world):
    h = world.deal_history
    assert not h.duplicated(["opp_id", "field", "changed_at"]).any()
    assert max(t.date() for t in h["changed_at"]) <= world.as_of


def test_amounts_are_not_revised_after_a_deal_closes(world):
    closed_at = world.stage_history.groupby("opp_id")["entered_at"].max()
    closed = set(world.opps.loc[world.opps["is_closed"], "opp_id"])
    amounts = field(world, "amount")
    late = [
        r
        for r in amounts.itertuples()
        if r.opp_id in closed and r.changed_at >= closed_at[r.opp_id]
    ]
    assert late == []


def test_every_simulated_close_date_change_is_kept(world):
    columns = ["opp_id", "changed_at", "close_date"]
    kept = set(field(world, "close_date")[columns].itertuples(index=False, name=None))
    simulated = world.close_date_history[["opp_id", "changed_at", "value"]]
    assert set(simulated.itertuples(index=False, name=None)) <= kept


def test_amounts_go_up_and_down(world):
    step = field(world, "amount").groupby("opp_id")["amount_usd"].diff().dropna()
    assert (step > 0).any() and (step < 0).any() and not (step == 0).any()


def test_amount_values_are_positive(world):
    values = [v for v in field(world, "amount")["amount_usd"] if opt(v) is not None]
    assert min(values) > 0


def test_one_target_per_rep_per_quarter_while_they_are_employed(cfg, world):
    t = world.targets
    assert not t.duplicated(["rep_id", "quarter_start"]).any()
    per_quarter = t.groupby("quarter_start").size()
    assert [str(q) for q in per_quarter.index] == [
        f"{y}-{m:02d}-01" for y in (2025, 2026) for m in (1, 4, 7, 10)
    ]
    assert list(per_quarter) == [12] * 4 + [11] * 4
    assert max(t.loc[t["rep_id"] == ARCHIVED_REP, "quarter_start"]).year == 2025


def test_targets_are_round_and_at_least_the_floor(cfg, world):
    t = world.targets["target_usd"]
    assert (t >= cfg["targets"]["floor_usd"]).all()
    assert (t % cfg["targets"]["rounding_usd"] == 0).all()


def test_dbt_default_target_rule_matches_the_generator(cfg):
    project = yaml.safe_load((ROOT / "dbt" / "dbt_project.yml").read_text(encoding="utf-8"))
    names = ("target_growth_pct", "target_floor_usd", "target_rounding_usd")
    expected = [cfg["targets"][k] for k in ("growth", "floor_usd", "rounding_usd")]
    assert [project["vars"][n] for n in names] == expected

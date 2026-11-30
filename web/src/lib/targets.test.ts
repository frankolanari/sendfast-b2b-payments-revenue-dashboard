import { describe, expect, it } from "vitest";
import { draftFor, plannedEdits, removals, type TargetRow } from "./targets";

const Q = "2026-10-01";
const rep = (id: string, over: Partial<TargetRow> = {}): TargetRow => ({
  rep_id: id,
  rep_name: `Rep ${id}`,
  team: "smb",
  team_average_won_usd: 100000,
  growth_pct: 0.1,
  baseline_usd: 110000,
  baseline_source: "default",
  baseline_set_for_quarter: null,
  adjustment_usd: 5000,
  is_adjustment_edited: false,
  adjustment_set_for_quarter: null,
  seeded_target_usd: 115000,
  target_usd: 115000,
  ...over,
});
const rows = [rep("1"), rep("2", { adjustment_usd: -10000 })];

describe("the draft", () => {
  it("opens with what is in force: a growth rate as a percentage", () => {
    expect(draftFor(rows)).toEqual({
      mode: "growth",
      value: "10",
      adjustments: { "1": "5000", "2": "-10000" },
    });
  });

  it("opens on the amount when the baseline was set as one", () => {
    const set = [rep("1", { baseline_source: "amount", growth_pct: null })];
    expect(draftFor(set)).toMatchObject({ mode: "amount", value: "110000" });
  });
});

describe("planned edits", () => {
  it("are empty when nothing changed", () => {
    expect(plannedEdits(rows, draftFor(rows), Q)).toEqual({
      edits: [],
      errors: [],
    });
  });

  it("send a new growth rate for the team as a fraction", () => {
    const draft = { ...draftFor(rows), value: "12.5" };
    expect(plannedEdits(rows, draft, Q).edits).toEqual([
      { scope: "team", subject_id: "smb", quarter_start: Q, growth_pct: 0.125 },
    ]);
  });

  it("send an amount when the reader switches to one", () => {
    const draft = {
      ...draftFor(rows),
      mode: "amount" as const,
      value: "120,000",
    };
    expect(plannedEdits(rows, draft, Q).edits).toEqual([
      {
        scope: "team",
        subject_id: "smb",
        quarter_start: Q,
        baseline_usd: 120000,
      },
    ]);
  });

  it("send only the reps whose adjustment changed", () => {
    const draft = draftFor(rows);
    draft.adjustments["2"] = "0";
    expect(plannedEdits(rows, draft, Q).edits).toEqual([
      { scope: "rep", subject_id: "2", quarter_start: Q, adjustment_usd: 0 },
    ]);
  });

  it.each([
    [{ value: "" }, /growth rate/i],
    [{ value: "abc" }, /growth rate/i],
    [{ value: "-95" }, /growth rate/i],
    [{ value: "501" }, /growth rate/i],
    [{ mode: "amount" as const, value: "-1" }, /baseline/i],
    [{ adjustments: { "1": "lots", "2": "-10000" } }, /Rep 1/],
    [{ adjustments: { "1": "", "2": "-10000" } }, /Rep 1/],
  ])("refuse %j and send nothing", (change, message) => {
    const planned = plannedEdits(rows, { ...draftFor(rows), ...change }, Q);
    expect(planned.edits).toEqual([]);
    expect(planned.errors.join(" ")).toMatch(message);
  });
});

describe("removals", () => {
  it("clear only what was set for this quarter", () => {
    const set = [
      rep("1", {
        baseline_set_for_quarter: Q,
        adjustment_set_for_quarter: "2026-07-01",
      }),
      rep("2", {
        baseline_set_for_quarter: Q,
        adjustment_set_for_quarter: Q,
      }),
    ];
    expect(removals(set, Q)).toEqual([
      { scope: "team", subject_id: "smb", quarter_start: Q },
      { scope: "rep", subject_id: "2", quarter_start: Q },
    ]);
  });

  it("are empty when nothing was set", () => {
    expect(removals(rows, Q)).toEqual([]);
  });
});

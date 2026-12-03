import { describe, expect, it } from "vitest";
import { coverageGoal, forecastGoal, wonGoal } from "./goals";

const row = {
  won_usd: 372600,
  won_deals: 10,
  forecast_usd: 3994811,
  open_usd: 6757900,
  target_usd: 2825000,
  remaining_usd: 2452400,
  attainment: 0.1319,
  forecast_attainment: 1.4141,
  coverage: 2.756,
  won_gap_usd: -2452400,
  forecast_gap_usd: 1169811,
};
const PERIOD = "Oct 1 – Dec 31, 2026";

describe("won against target", () => {
  it("marks the target and says what is left", () => {
    expect(wonGoal(row, PERIOD, false)).toEqual({
      kind: "bar",
      headline: "$372.6K",
      value: 372600,
      label: "Won",
      target: 2825000,
      targetName: "Target",
      endLabel: "13%",
      summary: "$2.5M left to go",
      details: [`${PERIOD} · 10 deals`],
    });
  });
  it("says how far over once passed", () => {
    const over = wonGoal(
      { ...row, attainment: 1.28, won_gap_usd: 791000 },
      PERIOD,
      false,
    );
    expect(over.endLabel).toBe("128%");
    expect(over.summary).toBe("$791K over target");
  });
  it("says why there is no target", () => {
    const none = {
      ...row,
      target_usd: null,
      attainment: null,
      won_gap_usd: null,
    };
    expect(wonGoal(none, PERIOD, true).summary).toBe(
      "No target by segment or lead source",
    );
    expect(wonGoal(none, PERIOD, false).summary).toBe("No target");
    expect(wonGoal(none, PERIOD, false).target).toBeNull();
    expect(wonGoal(none, PERIOD, false).endLabel).toBeUndefined();
  });
});

describe("forecast against target", () => {
  it("adds the record of past forecasts as signed figures", () => {
    const goal = forecastGoal(row, PERIOD, false, {
      quarters: 7,
      lowest_miss: -0.655,
      highest_miss: -0.108,
    });
    expect(goal.summary).toBe("141% of target · $1.2M over");
    expect(goal.details).toEqual([
      PERIOD,
      "Past actual vs forecast: −66% to −11%",
    ]);
    expect(
      forecastGoal(row, PERIOD, false, {
        quarters: 3,
        lowest_miss: -0.2,
        highest_miss: 0.05,
      }).details[1],
    ).toBe("Past actual vs forecast: −20% to +5%");
  });
  it("leaves the record out when there is none", () => {
    expect(forecastGoal(row, PERIOD, false, undefined).details).toEqual([
      PERIOD,
    ]);
  });
});

describe("pipeline coverage", () => {
  it("is the ratio with the two figures behind it", () => {
    expect(coverageGoal(row, false)).toMatchObject({
      kind: "figure",
      headline: "2.8×",
      summary: "$6.8M open · $2.5M left to win",
    });
  });
  it("handles a met target and a missing one", () => {
    expect(coverageGoal({ ...row, is_target_met: true }, false)).toMatchObject({
      headline: "Met",
      summary: "Target met",
    });
    expect(
      coverageGoal(
        { ...row, target_usd: null, coverage: null, remaining_usd: null },
        true,
      ),
    ).toMatchObject({
      headline: "–",
      summary: "No target by segment or lead source",
      details: ["$6.8M open"],
    });
  });
});

describe("coverage needed", () => {
  const row = {
    coverage: 2.867,
    open_usd: 6757900,
    remaining_usd: 2357400,
    coverage_needed: 3.021,
    win_rate_12m: 0.331,
    closed_12m: 426,
  };
  it("is the first detail under the ratio", () => {
    expect(coverageGoal(row, false).details[0]).toBe(
      "3.0× needed (1 ÷ 33.1% win rate, last 12 months)",
    );
  });
  it("is not judged on too few closed deals", () => {
    expect(coverageGoal({ ...row, closed_12m: 4 }, false).details[0]).toMatch(
      /^Needed: too few closed deals/,
    );
  });
});

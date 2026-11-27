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
};
const PERIOD = "Oct 1 – Dec 31, 2026";

describe("won against target", () => {
  it("gives the figure, the share of the target and the period", () => {
    expect(wonGoal(row, PERIOD, false)).toEqual({
      value: 372600,
      label: "Won",
      filled: 13.19,
      summary: "13% of the $2.8M target",
      details: [`${PERIOD} · 10 deals`],
    });
  });
  it("fills the bar at most once, keeping the true figure", () => {
    const over = wonGoal({ ...row, attainment: 1.28 }, PERIOD, false);
    expect(over.filled).toBe(100);
    expect(over.summary).toBe("128% of the $2.8M target");
  });
  it("says why there is no target", () => {
    const none = { ...row, target_usd: null, attainment: null };
    expect(wonGoal(none, PERIOD, true).summary).toBe(
      "No target by segment or lead source",
    );
    expect(wonGoal(none, PERIOD, false).summary).toBe("No target");
    expect(wonGoal(none, PERIOD, false).filled).toBeNull();
  });
});

describe("forecast against target", () => {
  it("adds the record of past forecasts as signed figures", () => {
    const goal = forecastGoal(row, PERIOD, false, {
      quarters: 7,
      lowest_miss: -0.655,
      highest_miss: -0.108,
    });
    expect(goal.summary).toBe("141% of the $2.8M target");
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
  it("measures against what is left to win, full at four times", () => {
    const goal = coverageGoal(row, false);
    expect(goal.summary).toBe("2.8× the $2.5M left to win");
    expect(goal.filled).toBeCloseTo(68.9, 1);
    expect(goal.details).toEqual(["Bar is full at 4×"]);
  });
  it("handles a met target and a missing one", () => {
    expect(coverageGoal({ ...row, is_target_met: true }, false)).toMatchObject({
      summary: "Target met",
      filled: 100,
      details: [],
    });
    expect(
      coverageGoal({ ...row, target_usd: null, coverage: null }, true),
    ).toMatchObject({
      summary: "No target by segment or lead source",
      filled: null,
    });
  });
});

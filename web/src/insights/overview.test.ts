import { describe, expect, it } from "vitest";
import {
  compositionHeadline,
  coverageHeadline,
  stageHeadline,
  trendHeadline,
} from "./overview";

describe("fixed-form headlines", () => {
  it("trend: the latest won, forecast and target", () => {
    expect(
      trendHeadline([
        { actual_usd: 100000, forecast_usd: 100000, target_usd: 50000 },
        { actual_usd: null, forecast_usd: 400000, target_usd: 300000 },
      ]),
    ).toBe("Won $100K · Forecast $400K · Target $300K");
  });
  it("trend: leaves out what doesn't exist", () => {
    expect(
      trendHeadline([
        { actual_usd: 100000, forecast_usd: null, target_usd: null },
      ]),
    ).toBe("Won $100K");
    expect(trendHeadline([])).toBe("No days in this period");
  });
  it("composition: secured against open", () => {
    expect(
      compositionHeadline([
        { part: "won", share: 0.093, value_usd: 1, forecast_usd: 4000000 },
        { part: "proposal", share: 0.907, value_usd: 1 },
      ]),
    ).toBe("Closed won 9% · open deals 91% of $4M forecast");
    expect(
      compositionHeadline([{ part: "won", share: null, forecast_usd: 0 }]),
    ).toBe("Nothing won or expected in this period");
  });
  it("coverage and stages", () => {
    expect(coverageHeadline({ coverage: 2.756, remaining_usd: 2452400 })).toBe(
      "2.8× what is left to win",
    );
    expect(coverageHeadline({ is_target_met: true })).toBe("Target met");
    expect(coverageHeadline({ remaining_usd: null })).toBe("No target");
    expect(stageHeadline({ all_open_usd: 6757900, all_deals: 76 })).toBe(
      "$6.8M open across 76 deals",
    );
  });
});

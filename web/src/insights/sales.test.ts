import { describe, expect, it } from "vitest";
import {
  attainmentFinding,
  changeFinding,
  coverageFinding,
  trackRecordFinding,
} from "./sales";

describe("won against target", () => {
  it("states the share, or that the target is met", () => {
    expect(
      attainmentFinding({ target_usd: 100, attainment: 0.13 }, false),
    ).toBe("13% of target");
    expect(
      attainmentFinding(
        { target_usd: 100, attainment: 1.2, is_target_met: true },
        false,
      ),
    ).toBe("Target met: 120%");
  });
  it("explains a missing target", () => {
    expect(attainmentFinding({ target_usd: null }, true)).toBe(
      "Targets are set per rep, not by segment or lead source",
    );
    expect(attainmentFinding({ target_usd: null }, false)).toBe(
      "No target for this period",
    );
  });
});

describe("coverage", () => {
  it("never shows a ratio without something left to win", () => {
    expect(coverageFinding({ target_usd: 100, coverage: 2.76 })).toBe(
      "Open pipeline is 2.8 times what is left to win",
    );
    expect(coverageFinding({ target_usd: 100, is_target_met: true })).toBe(
      "Target met",
    );
    expect(coverageFinding({ target_usd: null })).toBe("No target to cover");
    expect(
      coverageFinding({ target_usd: 100, coverage: 0, open_deals: 0 }),
    ).toBe("Nothing open and due in this period");
  });
});

describe("change on the period before", () => {
  const row = { closed_deals: 104, previous_closed_deals: 117 };
  const points = (v: number) => `${Math.round(Math.abs(v) * 100)} points`;
  it("says which way and by how much", () => {
    expect(changeFinding(row, -0.031, points)).toBe(
      "Down 3 points on the stretch before",
    );
    expect(changeFinding(row, 0.05, points)).toBe(
      "Up 5 points on the stretch before",
    );
    expect(changeFinding(row, 0, points)).toBe("Unchanged");
  });
  it("won't compare too few deals", () => {
    expect(
      changeFinding({ ...row, previous_closed_deals: 4 }, 0.5, points),
    ).toBe("Too few closed deals to compare (under 10)");
    expect(changeFinding({ closed_deals: 0 }, null, points)).toBe(
      "No closed deals to measure",
    );
  });
});

describe("forecast track record", () => {
  it("names the range when every quarter fell short", () => {
    expect(
      trackRecordFinding({
        quarters: 7,
        quarters_below: 7,
        smallest_shortfall: 0.108,
        largest_shortfall: 0.655,
      }),
    ).toBe(
      "Past forecasts ran high: actual came in 11% to 66% below, in all 7 quarters",
    );
  });
  it("counts them otherwise, and says when there is none", () => {
    expect(trackRecordFinding({ quarters: 7, quarters_below: 2 })).toBe(
      "Actual came in below forecast in 2 of 7 past quarters",
    );
    expect(trackRecordFinding(undefined)).toBe(
      "No completed quarter to compare the forecast with",
    );
  });
});

import { describe, expect, it } from "vitest";
import { changeFinding, trackRecordFinding } from "./sales";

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

import { describe, expect, it } from "vitest";
import {
  basisText,
  methodFinding,
  quarterChance,
  quarterHeadline,
  quarterNotes,
  quarterPartLabel,
  quarterPartWorking,
  quarterRateWorking,
  ranText,
} from "./quarter";

const head = {
  forecast_usd: 3276487.5,
  weighted_forecast_usd: 3994811.38,
  quarter_start: "2026-10-01T00:00:00Z",
  days_in: 31,
  quarters_used: 4,
  first_basis_quarter_start: "2025-10-01T00:00:00Z",
  last_basis_quarter_start: "2026-07-01T00:00:00Z",
};
const won = {
  ...head,
  part: "won",
  deals: 10,
  amount_usd: 372600,
  rate: 1,
  value_usd: 372600,
};
const negotiation = {
  ...head,
  part: "negotiation",
  deals: 29,
  amount_usd: 2930400,
  rate: 0.5902,
  rate_due_deals: 61,
  rate_won_deals: 36,
  value_usd: 1729416.39,
};
const fresh = {
  ...head,
  part: "new_business",
  deals: 11,
  amount_usd: 496200,
  rate: 0.25,
  value_usd: 124050,
};

describe("quarter-end forecast in words", () => {
  it("names the parts", () => {
    expect(quarterPartLabel("won")).toBe("Won so far");
    expect(quarterPartLabel("new_business")).toBe("Expected new business");
    expect(quarterPartLabel("proposal")).toBe("Proposal");
  });
  it("headline: the forecast against the weighted one", () => {
    expect(quarterHeadline([won])).toBe(
      "$3.3M expected in Q4 2026 · weighted forecast $4M",
    );
    expect(quarterHeadline([])).toBe("No forecast for this quarter");
  });
  it("the quarters it learns from", () => {
    expect(basisText(head)).toBe("Q4 2025 to Q3 2026");
    expect(
      basisText({
        ...head,
        quarters_used: 1,
        first_basis_quarter_start: "2026-07-01",
      }),
    ).toBe("Q3 2026");
  });
  it("each part's multiplier", () => {
    expect(quarterChance(won)).toBe("100% (already won)");
    expect(quarterChance(negotiation)).toBe("59.0% (36 of 61)");
    expect(quarterChance(fresh)).toBe("÷ 4 quarters");
    expect(quarterChance({ ...negotiation, rate: null })).toBe(
      "No deals to measure",
    );
  });
  it("the sum behind each part", () => {
    expect(quarterPartWorking(won)).toBe(
      "10 deals · $372,600 won, counted in full",
    );
    expect(quarterPartWorking(negotiation)).toBe(
      "29 deals · $2,930,400 × 59.0% (36 of 61) = $1,729,416",
    );
    expect(quarterPartWorking(fresh)).toBe(
      "11 deals · $496,200 won outside the forecast in Q4 2025 to Q3 2026 ÷ 4 quarters = $124,050",
    );
  });
  it("a rate, written out", () => {
    expect(quarterRateWorking(negotiation)).toBe(
      "36 won by quarter end ÷ 61 open and due 31 days into Q4 2025 to Q3 2026 = 59.0%",
    );
  });
  it("notes say what the method counts", () => {
    const notes = quarterNotes([won]);
    expect(notes[0]).toContain(
      "31 days into each of the 4 quarters Q4 2025 to Q3 2026",
    );
    expect(notes.join(" ")).toContain("bookings by close date");
    expect(quarterNotes([])).toEqual([]);
  });
});

describe("the two methods' track record", () => {
  it("says which way a forecast missed", () => {
    expect(ranText("high")).toBe("ran high");
    expect(ranText("low")).toBe("ran low");
    expect(ranText(null)).toBe("");
  });
  it("compares the methods over the same quarters", () => {
    expect(
      methodFinding({
        compared_quarters: 6,
        quarter_closer: 5,
        average_quarter_accuracy: 0.684,
        average_accuracy: 0.2155,
      }),
    ).toBe(
      "Quarter-end forecast closer in 5 of 6 quarters · average accuracy 68% against 22% weighted",
    );
    expect(methodFinding({ compared_quarters: 0 })).toBeNull();
  });
});

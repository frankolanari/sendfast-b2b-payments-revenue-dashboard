/** The audit's failures (2026-11-25), each now a test. */
import { describe, expect, it } from "vitest";
import {
  activationInsight,
  bridgeInsight,
  cohortInsight,
  firstYearInsight,
  trendInsight,
} from "./revenue";

describe("never compare one thing with itself", () => {
  it("one source on first-year revenue", () => {
    expect(
      firstYearInsight([
        {
          lead_source: "partner",
          accounts: 16,
          median_net_revenue_first_12m_usd: 55239,
        },
      ]).title,
    ).toMatch(/median of 16 accounts/);
  });
});

describe("small samples are not ranked", () => {
  it("cohorts and activation", () => {
    expect(
      cohortInsight([
        {
          cohort_quarter: "2025Q1",
          months_since_live: 12,
          cohort_accounts: 3,
          logo_retention: 0,
        },
      ]).title,
    ).toMatch(/Too few/);
    expect(
      activationInsight([
        { activation_speed: "slow", accounts: 4, churn_rate: 1 },
        { activation_speed: "fast", accounts: 30, churn_rate: 0.1 },
      ]).title,
    ).toMatch(/Too few/);
  });
});

describe("real findings still show", () => {
  it("finds the planted cohort story", () => {
    const grid = [
      ["2024Q4", 0.72],
      ["2025Q1", 0.31],
      ["2025Q2", 0.8],
      ["2025Q3", 0.47],
    ].map(([q, r]) => ({
      cohort_quarter: q,
      months_since_live: 12,
      cohort_accounts: 29,
      logo_retention: r,
    }));
    expect(cohortInsight(grid).highlight?.cohort_quarter).toBe("2025Q1");
  });
  it("compares the first and last month of the trend", () => {
    const rows = [
      { month: "2025-11-01", fee: 100 },
      { month: "2026-10-01", fee: 150 },
    ];
    expect(trendInsight(rows, [{ key: "fee", label: "Fee" }]).title).toBe(
      "Net revenue up 50%: $100 in Nov 2025 to $150 in Oct 2026",
    );
  });
  it("bridge with gains only", () => {
    expect(
      bridgeInsight(
        [
          { step: "start", amount_usd: 1 },
          { step: "new", amount_usd: 500 },
        ],
        { new: "New" },
      ).title,
    ).toBe("New added $500; nothing was lost");
  });
});

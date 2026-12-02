import { describe, expect, it } from "vitest";
import {
  accountsInCell,
  cohortHistory,
  NOW_TEXT,
  STATUS_TEXT,
} from "./cohortAccounts";

const month = (
  account_id: string,
  months_since_live: number,
  month_status: string,
  over: Record<string, unknown> = {},
) => ({
  account_id,
  account_name: `Company ${account_id}`,
  cohort_quarter: "2025Q1",
  months_since_live,
  month_status,
  is_active: month_status === "active",
  active_months_to_date: 0,
  churn_type: null,
  ...over,
});
const rows = [
  month("a", 0, "active", { active_months_to_date: 1 }),
  month("a", 1, "active", { active_months_to_date: 2 }),
  month("a", 2, "quiet", { active_months_to_date: 2 }),
  month("b", 0, "active", { active_months_to_date: 1, churn_type: "silent" }),
  month("b", 1, "contract_ended", {
    active_months_to_date: 1,
    churn_type: "silent",
  }),
  month("c", 0, "active", { cohort_quarter: "2025Q2" }),
];

describe("a cohort square's accounts", () => {
  it("lists the cohort's accounts as they stood that month", () => {
    expect(
      accountsInCell(rows, "2025Q1", 1, "all").map((r) => r.account_id),
    ).toEqual(["a", "b"]);
    expect(
      accountsInCell(rows, "2025Q1", 1, "active").map((r) => r.account_id),
    ).toEqual(["a"]);
    expect(
      accountsInCell(rows, "2025Q1", 1, "inactive").map((r) => r.account_id),
    ).toEqual(["b"]);
  });
  it("words each status", () => {
    expect(STATUS_TEXT.quiet).toBe("Quiet (no payment)");
    expect(NOW_TEXT(null)).toBe("Active");
    expect(NOW_TEXT("silent")).toBe("Churned (silent)");
    expect(NOW_TEXT("contract")).toBe("Contract ended");
  });
});

describe("a whole cohort, month by month", () => {
  it("gives each account its months in order and how many were active", () => {
    const got = cohortHistory(rows, "2025Q1", "all");
    expect(got.map((r) => r.account_id)).toEqual(["a", "b"]);
    expect(got[0]).toMatchObject({
      months_seen: 3,
      active_months: 2,
      history: "●●○",
    });
    expect((got[0]!.months as unknown[]).length).toBe(3);
  });
  it("filters by how the account stands now", () => {
    expect(
      cohortHistory(rows, "2025Q1", "active").map((r) => r.account_id),
    ).toEqual(["a"]);
    expect(
      cohortHistory(rows, "2025Q1", "inactive").map((r) => r.account_id),
    ).toEqual(["b"]);
  });
});

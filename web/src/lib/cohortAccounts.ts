/**
 * The accounts behind the cohort retention grid (owner, 2026-12-02). Only picks, groups and words
 * the rows of the cohort_accounts query; every status and count comes from the mart.
 */
import type { Row } from "@/api/useCard";
import { toNumber } from "./format";

export type CohortView = "all" | "active" | "inactive";

export const STATUS_TEXT: Record<string, string> = {
  active: "Active",
  quiet: "Quiet (no payment)",
  contract_ended: "Contract ended",
  not_started: "No payment yet",
};

/** How the account stands today. */
export const NOW_TEXT = (churnType: unknown) =>
  churnType === "contract"
    ? "Contract ended"
    : churnType === "silent"
      ? "Churned (silent)"
      : "Active";

/** One square: the cohort's accounts in that month, all of them or by status then. */
export function accountsInCell(
  rows: Row[],
  cohort: string,
  monthsSinceLive: number,
  view: CohortView,
): Row[] {
  return rows.filter(
    (r) =>
      r.cohort_quarter === cohort &&
      toNumber(r.months_since_live) === monthsSinceLive &&
      (view === "all" || (r.is_active === true) === (view === "active")),
  );
}

/** One cohort: each account with its months in order, filtered by how it stands now. */
export function cohortHistory(
  rows: Row[],
  cohort: string,
  view: CohortView,
): Row[] {
  const by = new Map<string, Row[]>();
  for (const r of rows)
    if (r.cohort_quarter === cohort)
      by.set(String(r.account_id), [
        ...(by.get(String(r.account_id)) ?? []),
        r,
      ]);
  return [...by.values()]
    .map((months): Row => {
      const last = months[months.length - 1]!;
      return {
        ...last,
        months,
        months_seen: months.length,
        active_months: last.active_months_to_date,
        // For the download: one mark per month, filled when active.
        history: months.map((m) => (m.is_active === true ? "●" : "○")).join(""),
      };
    })
    .filter(
      (r) =>
        view === "all" ||
        (r.churn_type === null || r.churn_type === undefined) ===
          (view === "active"),
    );
}

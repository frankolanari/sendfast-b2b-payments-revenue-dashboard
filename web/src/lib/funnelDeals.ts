/**
 * The records behind one funnel step (owner, 2026-11-30): who dropped off there, who is still
 * sitting there, or everyone who reached it. It only picks, searches and orders the rows of the
 * funnel_deals query; no figure is worked out here.
 */
import type { Row } from "@/api/useCard";
import { toNumber } from "./format";

export type StageView = "dropped" | "open" | "reached";
export type SortKey =
  "company" | "owner" | "amount" | "stage" | "entered" | "status";

export interface StageRow {
  id: string;
  accountId: string;
  company: string;
  owner: string;
  amount: number | null;
  /** Where the deal is now (deal lists only). */
  stage?: string;
  /** The day it entered the stage; for a lead, the day it was created. */
  entered: string | null;
  status: string;
}

/**
 * Funnel ranks: 0 is a lead, 5 is won; the four between are the open stages. 6 is transacting
 * (owner, 2026-12-01): won, and the account has paid since.
 */
export const LEADS = 0;
export const WON = 5;
export const TRANSACTING = 6;
const ENTERED = [
  "created_date",
  "discovery_date",
  "qualified_date",
  "proposal_date",
  "negotiation_date",
  "won_date",
  "first_payment_date",
];

/** The lists a step offers, in the order shown; the first is who dropped off. */
export function viewsFor(rank: number): { key: StageView; label: string }[] {
  if (rank === LEADS)
    return [
      { key: "dropped", label: "No deal" },
      { key: "reached", label: "All leads" },
    ];
  if (rank === WON)
    return [
      { key: "dropped", label: "Not yet transacting" },
      { key: "reached", label: "All won" },
    ];
  if (rank === TRANSACTING) return [{ key: "reached", label: "Transacting" }];
  return [
    { key: "dropped", label: "Dropped off" },
    { key: "open", label: "Still open" },
    { key: "reached", label: "All that reached" },
  ];
}

const text = (v: unknown) =>
  v === null || v === undefined ? "" : String(v).slice(0, 200);

function statusAt(r: Row, rank: number): string {
  const reached = Number(r.stage_reached);
  if (rank === LEADS) return reached === LEADS ? "No deal" : "Became a deal";
  if (rank >= WON)
    return r.is_activated === true ? "Transacting" : "Not yet transacting";
  if (reached > rank) return "Moved on";
  return r.outcome === "lost" ? "Lost" : "Open";
}

export function stageRows(
  rows: Row[],
  rank: number,
  view: StageView,
): StageRow[] {
  return rows
    .filter((r) => {
      const reached = Number(r.stage_reached);
      if (rank === TRANSACTING) return r.is_activated === true;
      if (rank === WON && view === "dropped")
        return reached === WON && r.is_activated !== true;
      if (view === "reached") return reached >= rank;
      if (rank === LEADS) return reached === LEADS;
      return (
        reached === rank && r.outcome === (view === "dropped" ? "lost" : "open")
      );
    })
    .map((r) => {
      const date = r[ENTERED[rank]!];
      return {
        id: String(r.lead_id),
        accountId: text(r.account_id),
        company: text(r.account_name) || "Unknown company",
        owner: text(r.rep_name) || "No owner",
        amount: toNumber(r.amount_usd),
        entered: date ? String(date).slice(0, 10) : null,
        status: statusAt(r, rank),
      };
    });
}

export function search(rows: StageRow[], query: string): StageRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter(
    (r) =>
      r.company.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q),
  );
}

/** Blanks always last, whichever way the column is sorted. */
export function sortRows(
  rows: StageRow[],
  key: SortKey,
  direction: "asc" | "desc",
): StageRow[] {
  const way = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key] ?? null;
    const y = b[key] ?? null;
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const order =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y));
    return order * way || a.company.localeCompare(b.company);
  });
}

export type OutcomeView =
  "won" | "paying" | "not_paying" | "open" | "lost" | "all";
export const OUTCOME_VIEWS: { key: OutcomeView; label: string }[] = [
  { key: "won", label: "Won" },
  { key: "paying", label: "Transacting" },
  { key: "not_paying", label: "Not yet transacting" },
  { key: "open", label: "Still open" },
  { key: "lost", label: "Lost" },
  { key: "all", label: "All" },
];

/** The deal column each group-by choice reads. */
const GROUP_COLUMN: Record<string, string> = {
  segment: "segment",
  lead_source: "lead_source",
  rep: "rep_name",
  team: "rep_team",
  industry: "industry",
};
const OUTCOME_STATUS: Record<string, string> = {
  won: "Won",
  open: "Open",
  lost: "Lost",
};

/** The deals behind part of the source chart: one group or all, one outcome or all. */
export function sourceRows(
  rows: Row[],
  dimension: string,
  group: string | undefined,
  view: OutcomeView,
): StageRow[] {
  const column = GROUP_COLUMN[dimension]!;
  return rows
    .filter(
      (r) =>
        (group === undefined || String(r[column] ?? "unknown") === group) &&
        (view === "all" ||
          r.outcome === view ||
          (r.outcome === "won" &&
            (view === "paying") === (r.is_activated === true) &&
            (view === "paying" || view === "not_paying"))),
    )
    .map((r) => {
      const stage = text(r.stage);
      return {
        id: String(r.opportunity_id),
        accountId: text(r.account_id),
        company: text(r.account_name) || "Unknown company",
        owner: text(r.owner_name) || "No owner",
        amount: toNumber(r.amount_usd),
        stage: stage.charAt(0).toUpperCase() + stage.slice(1),
        entered: r.entered_date ? String(r.entered_date).slice(0, 10) : null,
        status:
          r.outcome === "won"
            ? r.is_activated === true
              ? "Won · transacting"
              : "Won · not yet transacting"
            : (OUTCOME_STATUS[String(r.outcome)] ?? ""),
      };
    });
}

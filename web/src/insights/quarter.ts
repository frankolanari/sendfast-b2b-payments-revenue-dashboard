/**
 * The quarter-end forecast in words (docs/proposals/2026-12-01-quarter-end-forecast.md). Every
 * number is a column of the quarter_forecast or forecast_track_record query; nothing is worked out
 * here. Unit-tested.
 */
import type { Row } from "@/api/useCard";
import { count, currency, percent, toNumber } from "@/lib/format";
import { quarterName } from "@/lib/period";
import { cap, num, plural } from "./common";

const dollars = (v: unknown) => currency(v, { compact: false });

export const quarterPartLabel = (part: unknown) =>
  part === "won"
    ? "Won so far"
    : part === "new_business"
      ? "Expected new business"
      : cap(part);

export function quarterHeadline(rows: Row[]): string {
  const first = rows[0];
  if (!first) return "No forecast for this quarter";
  return `${currency(first.forecast_usd)} expected in ${quarterName(first.quarter_start)} · weighted forecast ${currency(first.weighted_forecast_usd)}`;
}

/** The earlier quarters the rates and new business come from: "Q4 2025 to Q3 2026". */
export const basisText = (row: Row) =>
  num(row.quarters_used) > 1
    ? `${quarterName(row.first_basis_quarter_start)} to ${quarterName(row.last_basis_quarter_start)}`
    : quarterName(row.first_basis_quarter_start);

/** What a part's value is multiplied (or divided) by. */
export function quarterChance(row: Row): string {
  if (row.part === "won") return "100% (already won)";
  if (row.part === "new_business")
    return `÷ ${plural(num(row.quarters_used), "quarter")}`;
  if (toNumber(row.rate) === null) return "No deals to measure";
  return `${percent(row.rate)} (${count(row.rate_won_deals)} of ${count(row.rate_due_deals)})`;
}

/** The sum behind one part. */
export function quarterPartWorking(row: Row): string {
  const deals = plural(num(row.deals), "deal");
  if (row.part === "won")
    return `${deals} · ${dollars(row.value_usd)} won, counted in full`;
  if (row.part === "new_business")
    return `${deals} · ${dollars(row.amount_usd)} won outside the forecast in ${basisText(row)} ${quarterChance(row)} = ${dollars(row.value_usd)}`;
  return `${deals} · ${dollars(row.amount_usd)} × ${quarterChance(row)} = ${dollars(row.value_usd)}`;
}

/** A stage's chance of winning by quarter end, written out. */
export const quarterRateWorking = (row: Row) =>
  `${count(row.rate_won_deals)} won by quarter end ÷ ${count(row.rate_due_deals)} open and due ${num(row.days_in)} days into ${basisText(row)} = ${percent(row.rate)}`;

export function quarterNotes(rows: Row[]): string[] {
  const first = rows[0];
  if (!first) return [];
  const into = `${num(first.days_in)} days into each of the ${num(first.quarters_used)} quarters ${basisText(first)}`;
  return [
    `Chance of winning by quarter end: of the deals open in a stage and due, ${into}, the share won with a close date in their quarter. One rate per stage for the whole company: filters don't change it.`,
    `Expected new business: the average won per quarter, in those quarters, from deals that were neither won nor open and due ${num(first.days_in)} days in (new deals, deals pulled in from a later quarter, and past-due deals that came back).`,
    "Open deals past their close date aren't counted on their own; when such deals are won, they show up in new business. Figures are bookings by close date, not billed revenue.",
  ];
}

export const ranText = (v: unknown) =>
  v === "high" ? "ran high" : v === "low" ? "ran low" : "";

/** Which method came closer, over the quarters both have. */
export function methodFinding(row: Row | undefined): string | null {
  const quarters = num(row?.compared_quarters);
  if (!row || !quarters) return null;
  return `Quarter-end forecast closer in ${num(row.quarter_closer)} of ${quarters} quarters · average accuracy ${percent(row.average_quarter_accuracy, 0)} against ${percent(row.average_accuracy, 0)} weighted`;
}

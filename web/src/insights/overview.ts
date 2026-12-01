/** Overview headlines: figures in fixed forms that hold for any data. Unit-tested. */
import type { Row } from "@/api/useCard";
import { currency, percent, toNumber } from "@/lib/format";
import { num, plural } from "./common";
import { multiple } from "./goals";

const last = (rows: Row[], key: string) =>
  [...rows].reverse().find((r) => toNumber(r[key]) !== null)?.[key];

export function trendHeadline(rows: Row[]): string {
  if (!rows.length) return "No days in this period";
  return (
    [
      ["Won", "actual_usd"],
      ["Forecast", "forecast_usd"],
      ["Target", "target_usd"],
    ] as const
  )
    .map(([name, key]) => [name, last(rows, key)] as const)
    .filter(([, v]) => v !== undefined)
    .map(([name, v]) => `${name} ${currency(v)}`)
    .join(" · ");
}

export function compositionHeadline(rows: Row[]): string {
  const total = num(rows[0]?.forecast_usd);
  if (!total) return "Nothing won or expected in this period";
  const won = num(rows.find((r) => r.part === "won")?.share);
  return `Closed won ${percent(won, 0)} · open deals ${percent(1 - won, 0)} of ${currency(total)} forecast`;
}

export function coverageHeadline(row: Row): string {
  if (row.is_target_met) return "Target met";
  if (toNumber(row.coverage) === null) return "No target";
  return `${multiple(row.coverage)} what is left to win`;
}

/*
 * "Open pipeline" means every open deal on both pages (owner, 2026-12-01). Where only the deals
 * still on time count (forecast, coverage), the words say so and the rest is named.
 */

export function stageHeadline(row: Row | undefined): string {
  if (num(row?.past_due_deals))
    return `${currency(row!.total_open_usd)} open = ${currency(row!.all_open_usd)} on time + ${currency(row!.past_due_usd)} past close date`;
  return `${currency(row?.all_open_usd ?? 0)} open across ${plural(num(row?.all_deals), "deal")}`;
}

/** The stage bars, then one for the open deals past their close date, if there are any. */
export function stageBars(rows: Row[]): Row[] {
  const first = rows[0];
  if (!first || !num(first.past_due_deals)) return rows;
  return [
    ...rows,
    {
      stage: "past_due",
      deals: first.past_due_deals,
      open_usd: first.past_due_usd,
      // The forecast counts nothing for a deal whose date has passed.
      weighted_usd: 0,
    },
  ];
}

export const stageNote = (when: string) =>
  `Open deals with a close date in the period (${when}): on time by stage, then those past their close date.`;

export function coverageNote(row: Row, when: string): string {
  const left = num(row.overdue_deals)
    ? ` Not counted: ${currency(row.overdue_usd)} past its close date.`
    : "";
  return `On-time open pipeline (close date in ${when}) against target less won.${left}`;
}

export function openPipelineNote(row: Row): string {
  const late = num(row.past_due_deals);
  return `Every open deal as of Oct 31, 2026 · ${
    late
      ? `${currency(row.past_due_pipeline_usd)} of it past its close date (${plural(late, "deal")})`
      : "none past its close date"
  }`;
}

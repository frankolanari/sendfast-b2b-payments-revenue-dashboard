/** Overview headlines: figures in fixed forms that hold for any data. Unit-tested. */
import type { Row } from "@/api/useCard";
import { count, currency, percent, toNumber } from "@/lib/format";
import { judged, num, plural } from "./common";
import { multiple } from "./goals";

const last = (rows: Row[], key: string) =>
  [...rows].reverse().find((r) => toNumber(r[key]) !== null)?.[key];

export function trendHeadline(rows: Row[]): string {
  if (!rows.length) return "No days in this period";
  return (
    [
      ["Won", "actual_usd"],
      ["Weighted forecast", "forecast_usd"],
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
  return `Closed won ${percent(won, 0)} · open deals ${percent(1 - won, 0)} of ${currency(total)} weighted forecast`;
}

export function coverageHeadline(row: Row): string {
  if (row.is_target_met) return "Target met";
  if (toNumber(row.coverage) === null) return "No target";
  const need = judged(row) ? ` · ${multiple(row.coverage_needed)} needed` : "";
  return `${multiple(row.coverage)} what is left to win${need}`;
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
  const need = judged(row)
    ? ` Needed = 1 ÷ win rate: ${percent(row.win_rate_12m)} of ${count(row.closed_12m)} deals closed in the 12 months to Oct 31, 2026.`
    : "";
  return `On-time open pipeline (close date in ${when}) against target less won.${left}${need}`;
}

export function openPipelineNote(row: Row): string {
  const late = num(row.past_due_deals);
  return `Every open deal as of Oct 31, 2026 · ${
    late
      ? `${currency(row.past_due_pipeline_usd)} of it past its close date (${plural(late, "deal")})`
      : "none past its close date"
  }`;
}

/*
 * The composition shows its own working (owner, 2026-12-01): a reader can check each figure.
 * Every number here is a column of the composition query.
 */

const dollars = (v: unknown) => currency(v, { compact: false });

export function chanceText(row: Row): string {
  if (row.part === "won") return "100% (already won)";
  if (toNumber(row.probability) === null) return "No closed deals to measure";
  return `${percent(row.probability)} (${count(row.rate_won_deals)} of ${count(row.rate_closed_deals)})`;
}

/** The sum behind one part, or behind the whole forecast ("all"). */
export function partWorking(row: Row, part: string): string {
  if (part === "all")
    return `${plural(num(row.all_deals), "deal")} · ${dollars(row.all_amount_usd)} of deal value, counted as ${dollars(row.forecast_usd)}`;
  const deals = plural(num(row.deals), "deal");
  return part === "won"
    ? `${deals} · ${dollars(row.value_usd)} won, counted in full`
    : `${deals} · ${dollars(row.amount_usd)} × ${chanceText(row)} = ${dollars(row.value_usd)}`;
}

export function compositionNotes(rows: Row[]): string[] {
  const first = rows[0];
  if (!first) return [];
  const late = num(first.past_due_deals);
  const blank = rows.reduce((n, r) => n + num(r.no_amount_deals), 0);
  return [
    "Counted in forecast = deal value × chance of winning. Won deals count in full.",
    "Chance of winning: of the deals that reached a stage and closed in the 12 months to Oct 31, 2026, the share won. Each stage has one rate for the whole company: filters, deal size and age don't change it.",
    ...(late
      ? [
          `Not counted: ${plural(late, "open deal")} past their close date, worth ${currency(first.past_due_usd)}.`,
        ]
      : []),
    ...(blank
      ? [
          `${plural(blank, "deal")} ${blank === 1 ? "has" : "have"} no amount and ${blank === 1 ? "counts" : "count"} as $0.`,
        ]
      : []),
  ];
}

/** A stage's chance of winning, written out from the composition card's row. */
export const rateWorking = (row: Row) =>
  `${count(row.rate_won_deals)} won ÷ ${count(row.rate_closed_deals)} closed (${count(row.rate_won_deals)} won + ${count(row.rate_lost_deals)} lost) = ${percent(row.probability)}`;

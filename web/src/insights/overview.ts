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

export function stageHeadline(row: Row | undefined): string {
  return `${currency(row?.all_open_usd ?? 0)} open across ${plural(num(row?.all_deals), "deal")}`;
}

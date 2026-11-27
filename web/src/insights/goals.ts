/** The figures on the target cards, in fixed forms that hold for any data. Unit-tested. */
import type { Goal } from "@/charts/GoalCard";
import type { Row } from "@/api/useCard";
import { count, currency, percent, toNumber } from "@/lib/format";
import { num, plural } from "./common";

/** Coverage at which the bar is full. */
const FULL_COVERAGE = 4;

const full = (share: number) => Math.min(100, Math.max(0, share * 100));
const noTarget = (narrowed: boolean) =>
  narrowed ? "No target by segment or lead source" : "No target";

function againstTarget(row: Row, share: unknown, narrowed: boolean) {
  const known = toNumber(share);
  return known === null || toNumber(row.target_usd) === null
    ? { filled: null, summary: noTarget(narrowed) }
    : {
        filled: Math.round(full(known) * 100) / 100,
        summary: `${percent(known, 0)} of the ${currency(row.target_usd)} target`,
      };
}

export function wonGoal(row: Row, period: string, narrowed: boolean): Goal {
  return {
    value: num(row.won_usd),
    label: "Won",
    ...againstTarget(row, row.attainment, narrowed),
    details: [`${period} · ${plural(num(row.won_deals), "deal")}`],
  };
}

const signed = (v: unknown) => {
  const n = num(v);
  return `${n < 0 ? "−" : "+"}${percent(Math.abs(n), 0)}`;
};

export function forecastGoal(
  row: Row,
  period: string,
  narrowed: boolean,
  record: Row | undefined,
): Goal {
  return {
    value: num(row.forecast_usd),
    label: "Forecast",
    ...againstTarget(row, row.forecast_attainment, narrowed),
    details: [
      period,
      ...(record && num(record.quarters)
        ? [
            `Past actual vs forecast: ${signed(record.lowest_miss)} to ${signed(record.highest_miss)}`,
          ]
        : []),
    ],
  };
}

export function coverageGoal(row: Row, narrowed: boolean): Goal {
  const base = { value: num(row.open_usd), label: "Open pipeline" };
  if (row.is_target_met)
    return { ...base, filled: 100, summary: "Target met", details: [] };
  const times = toNumber(row.coverage);
  if (times === null || toNumber(row.target_usd) === null)
    return {
      ...base,
      filled: null,
      summary: noTarget(narrowed),
      details: [],
    };
  return {
    ...base,
    filled: full(times / FULL_COVERAGE),
    summary: `${times.toFixed(1)}× the ${currency(row.remaining_usd)} left to win`,
    details: [`Bar is full at ${count(FULL_COVERAGE)}×`],
  };
}

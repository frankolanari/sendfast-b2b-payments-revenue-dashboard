/** The figures on the target cards, in fixed forms that hold for any data. Unit-tested. */
import type { Goal } from "@/charts/GoalCard";
import type { Row } from "@/api/useCard";
import { currency, percent, toNumber } from "@/lib/format";
import { num, plural } from "./common";

const noTarget = (narrowed: boolean) =>
  narrowed ? "No target by segment or lead source" : "No target";

/** The target to mark, and how far the figure is from it. */
function againstTarget(
  row: Row,
  share: unknown,
  gap: unknown,
  narrowed: boolean,
) {
  const target = toNumber(row.target_usd);
  const known = toNumber(share);
  const short = toNumber(gap);
  if (target === null || known === null || short === null)
    return { target: null, targetName: "Target", summary: noTarget(narrowed) };
  return {
    target,
    targetName: "Target",
    summary: `${percent(known, 0)} of target · ${currency(Math.abs(short))} ${short < 0 ? "to go" : "over"}`,
  };
}

/** The share of target sits where the bar stops, so the footer only says what is left. */
export function wonGoal(row: Row, period: string, narrowed: boolean): Goal {
  const against = againstTarget(row, row.attainment, row.won_gap_usd, narrowed);
  const gap = num(row.won_gap_usd);
  return {
    value: num(row.won_usd),
    label: "Won",
    ...against,
    ...(against.target === null
      ? {}
      : {
          endLabel: percent(row.attainment, 0),
          summary: `${currency(Math.abs(gap))} ${gap < 0 ? "left to go" : "over target"}`,
        }),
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
    ...againstTarget(
      row,
      row.forecast_attainment,
      row.forecast_gap_usd,
      narrowed,
    ),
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

/** Coverage marks what is left to win on the open pipeline's bar. */
export function coverageGoal(row: Row, narrowed: boolean): Goal {
  const base = {
    value: num(row.open_usd),
    label: "Open pipeline",
    targetName: "Left to win",
    details: [] as string[],
  };
  if (row.is_target_met)
    return { ...base, target: null, summary: "Target met" };
  const times = toNumber(row.coverage);
  const left = toNumber(row.remaining_usd);
  if (times === null || left === null)
    return { ...base, target: null, summary: noTarget(narrowed) };
  return {
    ...base,
    target: left,
    summary: `${times.toFixed(1)}× what is left to win`,
  };
}

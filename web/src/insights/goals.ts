/** The figures on the target cards, in fixed forms that hold for any data. Unit-tested. */
import type { Goal } from "@/charts/GoalCard";
import type { Row } from "@/api/useCard";
import { currency, percent, toNumber } from "@/lib/format";
import { judged, MIN_SAMPLE, num, plural } from "./common";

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
    kind: "bar",
    headline: currency(row.won_usd),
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
    kind: "columns",
    headline: currency(row.forecast_usd),
    value: num(row.forecast_usd),
    label: "Weighted forecast",
    parts: [
      { label: "Won", value: num(row.won_usd) },
      { label: "Weighted pipeline", value: num(row.weighted_usd) },
    ],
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

export const multiple = (v: unknown) => {
  const n = toNumber(v);
  return n === null ? "–" : `${n.toFixed(1)}×`;
};

/** The multiple needed at the recent win rate, to judge the ratio against. */
function neededText(row: Row): string[] {
  if (toNumber(row.coverage_needed) === null) return [];
  return [
    judged(row)
      ? `${multiple(row.coverage_needed)} needed (1 ÷ ${percent(row.win_rate_12m)} win rate, last 12 months)`
      : `Needed: too few closed deals to say (under ${MIN_SAMPLE})`,
  ];
}

/** Coverage is a ratio: the figure alone. Its bar is in the pipeline health section. */
export function coverageGoal(row: Row, narrowed: boolean): Goal {
  const open = `${currency(row.open_usd)} open`;
  const times = toNumber(row.coverage);
  const known = times !== null && toNumber(row.remaining_usd) !== null;
  const summary = row.is_target_met
    ? "Target met"
    : known
      ? `${open} · ${currency(row.remaining_usd)} left to win`
      : noTarget(narrowed);
  return {
    kind: "figure",
    headline: row.is_target_met ? "Met" : multiple(known ? times : null),
    label: "On-time open pipeline ÷ left to win",
    value: num(row.open_usd),
    target: null,
    targetName: "Left to win",
    summary,
    details: row.is_target_met || !known ? [open] : neededText(row),
  };
}

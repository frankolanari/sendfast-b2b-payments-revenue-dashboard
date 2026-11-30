/**
 * What a chart says, as labelled figures in fixed forms (owner, 2026-11-30: no written findings).
 * The figures come from the card's rows; choosing which row to show follows the fairness rules
 * (a minimum sample, no ranking of one group or of missing data, nothing flagged when there is
 * nothing to flag). No metric is worked out here.
 */
import type { Row } from "@/api/useCard";
import { currency, percent, toNumber } from "@/lib/format";
import { knownGroups, MIN_SAMPLE, num, pickBy, plural } from "./common";

export interface Figure {
  label: string;
  value: string;
}

export interface Figured {
  figures: Figure[];
  /** The row a chart should highlight, only when the comparison is fair. */
  highlight?: Row;
}

const figure = (label: string, value: string): Figure => ({ label, value });

export function repsBelowFigures(rows: Row[]): Figured {
  const r = rows[0];
  return {
    figures: [
      figure(
        "Forecast below target",
        r
          ? `${num(r.reps_below)} of ${plural(num(r.reps_with_target), "rep")}`
          : "no rep",
      ),
    ],
  };
}

export function repPipelineFigures(rows: Row[]): Figured {
  if (!rows.length) return { figures: [] };
  if (rows.length === 1)
    return {
      figures: [
        figure("Open", currency(rows[0].open_pipeline_usd)),
        figure("Past close date", percent(rows[0].past_due_share, 0)),
      ],
    };
  const worst = pickBy(rows, "past_due_share", "max");
  const share = num(worst?.past_due_share);
  if (!worst || share === 0)
    return { figures: [figure("Past close date", "none")] };
  return {
    figures: [
      figure(
        "Largest past-due share",
        `${String(worst.rep_name)} ${percent(share, 0)}`,
      ),
    ],
    highlight: share >= 0.1 ? worst : undefined,
  };
}

export function velocityFigures(
  total: Row | undefined,
  groups: Row[],
  dimension: string,
): Figured {
  if (!total || num(total.closed_deals) < MIN_SAMPLE)
    return {
      figures: [
        figure("Too few closed deals to measure", `under ${MIN_SAMPLE}`),
      ],
    };
  const figures = [
    figure(
      "Won revenue per day",
      toNumber(total.velocity_usd_per_day) === null
        ? "–"
        : currency(total.velocity_usd_per_day),
    ),
  ];
  const sized = knownGroups(groups).filter(
    (r) => num(r.closed_deals) >= MIN_SAMPLE,
  );
  const best =
    sized.length > 1 ? pickBy(sized, "velocity_usd_per_day", "max") : undefined;
  if (!best || !num(best.velocity_usd_per_day)) return { figures };
  figures.push(
    figure(
      `Highest ${dimension}`,
      `${String(best.label)} ${currency(best.velocity_usd_per_day)}`,
    ),
  );
  return { figures, highlight: best };
}

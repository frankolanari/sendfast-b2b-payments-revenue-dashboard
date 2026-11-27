/** Findings for Overview and Team. Pure functions of the card rows; unit-tested. */
import type { Row } from "@/api/useCard";
import { percent, toNumber } from "@/lib/format";
import { span } from "@/lib/period";
import { MIN_SAMPLE, num } from "./common";

const PER_REP = "Targets are set per rep, not by segment or lead source";

export function attainmentFinding(row: Row, narrowed: boolean): string {
  if (toNumber(row.target_usd) === null)
    return narrowed ? PER_REP : "No target for this period";
  const share = percent(row.attainment, 0);
  return row.is_target_met ? `Target met: ${share}` : `${share} of target`;
}

export const multiple = (v: unknown) => {
  const n = toNumber(v);
  return n === null ? "–" : `${n.toFixed(1)}×`;
};

export function coverageFinding(row: Row): string {
  if (toNumber(row.target_usd) === null) return "No target to cover";
  if (row.is_target_met) return "Target met";
  if (toNumber(row.open_deals) === 0)
    return "Nothing open and due in this period";
  const times = toNumber(row.coverage);
  return times === null
    ? "No target to cover"
    : `Open pipeline is ${times.toFixed(1)} times what is left to win`;
}

/** Which way a ratio moved; silent about direction when either side has too few deals. */
export function changeFinding(
  row: Row,
  change: unknown,
  size: (v: number) => string,
): string {
  if (!num(row.closed_deals)) return "No closed deals to measure";
  const delta = toNumber(change);
  if (
    delta === null ||
    num(row.closed_deals) < MIN_SAMPLE ||
    num(row.previous_closed_deals) < MIN_SAMPLE
  )
    return `Too few closed deals to compare (under ${MIN_SAMPLE})`;
  if (delta === 0) return "Unchanged";
  const before = row.previous_first_day
    ? `from ${span(String(row.previous_first_day).slice(0, 10), String(row.previous_last_day).slice(0, 10))}`
    : "on the stretch before";
  return `${delta > 0 ? "Up" : "Down"} ${size(delta)} ${before}`;
}

export function trackRecordFinding(row: Row | undefined): string {
  const quarters = num(row?.quarters);
  if (!row || !quarters)
    return "No completed quarter to compare the forecast with";
  const below = num(row.quarters_below);
  if (below === quarters)
    return `Past forecasts ran high: actual came in ${percent(row.smallest_shortfall, 0)} to ${percent(row.largest_shortfall, 0)} below, in all ${quarters} quarters`;
  return `Actual came in below forecast in ${below} of ${quarters} past quarters`;
}

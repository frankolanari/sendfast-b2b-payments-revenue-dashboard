/** Rules every chart's figures follow (owner, 2026-11-25: they must hold under any filter). */
import type { Row } from "@/api/useCard";
import { toNumber } from "@/lib/format";

/** A group needs at least this many records before it is compared or ranked. */
export const MIN_SAMPLE = 10;

export const num = (v: unknown) => toNumber(v) ?? 0;

export const cap = (v: unknown) => {
  const s = String(v ?? "");
  if (s === "smb") return "SMB";
  return s === "mid_market"
    ? "Mid-market"
    : s.charAt(0).toUpperCase() + s.slice(1);
};

/** A group whose key is missing CRM data is never ranked. */
export const knownGroups = (rows: Row[]) =>
  rows.filter((r) => r.grp !== "unknown");

/** "unknown" is a missing CRM value, not a lead source: insights never rank it. */
export const knownSources = (rows: Row[]) =>
  rows.filter((r) => r.lead_source !== "unknown");

export const pickBy = (
  rows: Row[],
  key: string,
  dir: "min" | "max",
): Row | undefined =>
  rows.reduce<Row | undefined>((best, r) => {
    const v = toNumber(r[key]);
    if (v === null) return best;
    const b = best ? toNumber(best[key]) : null;
    return b === null || (dir === "max" ? v > b : v < b) ? r : best;
  }, undefined);

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export const plural = (n: number, word: string) =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** Whether there is a needed-coverage figure resting on enough closed deals to judge by. */
export const judged = (row: Record<string, unknown>) =>
  num(row.coverage_needed) > 0 && num(row.closed_12m) >= MIN_SAMPLE;

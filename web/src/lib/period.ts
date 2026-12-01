/**
 * Periods (owner, 2026-11-27): a date range, a week, a month, a quarter or a year. Every one
 * resolves to a start and an end date. Weeks are seven days counted from a chosen date, even
 * across a month end. Dates are UTC calendar dates over the fixed as-of date (D11, D15).
 */

export const AS_OF = "2026-10-31";
/** First day of the data window. */
export const DATA_FROM = "2024-11-01";

export interface Period {
  label: string;
  from: string | null;
  to: string | null;
  /** The period as it reads inside a sentence: "in Q4 2026". */
  phrase: string;
  /** The label in the middle of a note: "Deals closed, last 12 months". */
  inline: string;
  /** A week that runs past the last day of data. */
  partial: boolean;
}

export const PRESETS = {
  t12: {
    label: "Last 12 months",
    from: "2025-11-01",
    to: AS_OF,
    phrase: "in the last 12 months",
  },
  sep2026: {
    label: "Sep 2026",
    from: "2026-09-01",
    to: "2026-09-30",
    phrase: "in Sep 2026",
  },
  y2025: {
    label: "2025",
    from: "2025-01-01",
    to: "2025-12-31",
    phrase: "in 2025",
  },
  all: { label: "All time", from: null, to: null, phrase: "across all time" },
} as const;

const DAY_MS = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date in ISO form (rejects Feb 30). */
export function isDate(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v);
}

const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const addDays = (iso: string, n: number) =>
  new Date(toTime(iso) + n * DAY_MS).toISOString().slice(0, 10);

/** The last day of a month; month is 1-12. */
const monthEnd = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

const short = (iso: string, year: boolean) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(year ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(toTime(iso));

/** "Oct 1 – Oct 30, 2026", naming both years only when they differ. */
export function span(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${short(from, !sameYear)} – ${short(to, true)}`;
}

export const quarterKey = (year: number, quarter: number) =>
  `q:${year}-${quarter}`;
export const monthKey = (yearMonth: string) => `m:${yearMonth}`;
export const yearKey = (year: number) => `y:${year}`;
export const weekKey = (start: string, week: number) => `w:${start}:${week}`;
export const rangeKey = (from: string, to: string) => `d:${from}..${to}`;

/** How many weeks counted from `start` have begun by the last day of data (at least 1). */
export function weekStartsAfter(start: string): number {
  return Math.max(
    1,
    Math.floor((toTime(AS_OF) - toTime(start)) / (7 * DAY_MS)) + 1,
  );
}

function period(label: string, from: string, to: string): Period {
  return {
    label,
    inline: label,
    from,
    to,
    phrase: `in ${label}`,
    partial: false,
  };
}

/** The period a URL key names, or null when it names none. */
export function resolvePeriod(key: string): Period | null {
  if (Object.hasOwn(PRESETS, key)) {
    const preset = PRESETS[key as keyof typeof PRESETS];
    // Only the worded presets lower-case inside a sentence; "Sep 2026" stays as it is.
    const inline =
      key === "t12" || key === "all"
        ? preset.label.toLowerCase()
        : preset.label;
    return { ...preset, inline, partial: false };
  }
  let m = /^q:(\d{4})-([1-4])$/.exec(key);
  if (m) {
    const [year, q] = [Number(m[1]), Number(m[2])];
    const first = `${year}-${String(q * 3 - 2).padStart(2, "0")}-01`;
    return period(`Q${q} ${year}`, first, monthEnd(year, q * 3));
  }
  m = /^m:(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  if (m) {
    const [year, mon] = [Number(m[1]), Number(m[2])];
    const first = `${m[1]}-${m[2]}-01`;
    const label = new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(toTime(first));
    return period(label, first, monthEnd(year, mon));
  }
  m = /^y:(\d{4})$/.exec(key);
  if (m) return period(m[1]!, `${m[1]}-01-01`, `${m[1]}-12-31`);
  m = /^w:(\d{4}-\d{2}-\d{2}):([1-9]\d{0,2})$/.exec(key);
  if (m && isDate(m[1]!)) {
    const week = Number(m[2]);
    const from = addDays(m[1]!, (week - 1) * 7);
    const to = addDays(from, 6);
    const label = `Week ${week} · ${span(from, to)}`;
    return {
      label,
      inline: `week ${week} (${span(from, to)})`,
      from,
      to,
      phrase: `in week ${week} (${span(from, to)})`,
      partial: to > AS_OF,
    };
  }
  m = /^d:(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (m && isDate(m[1]!) && isDate(m[2]!) && m[1]! <= m[2]!) {
    const label = span(m[1]!, m[2]!);
    return {
      label,
      inline: label,
      from: m[1]!,
      to: m[2]!,
      phrase: `from ${label}`,
      partial: false,
    };
  }
  return null;
}

/** The whole quarter that starts on this day. */
export function quarterWindow(start: string): { from: string; to: string } {
  const [year, mon] = [Number(start.slice(0, 4)), Number(start.slice(5, 7))];
  return { from: start, to: monthEnd(year, mon + 2) };
}

/** The quarter a date falls in: "Q3 2026". */
export const quarterName = (iso: unknown) => {
  const s = String(iso);
  return `Q${Math.floor((Number(s.slice(5, 7)) - 1) / 3) + 1} ${s.slice(0, 4)}`;
};

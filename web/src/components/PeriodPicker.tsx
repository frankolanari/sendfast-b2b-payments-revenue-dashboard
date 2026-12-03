import { SNAPSHOT } from "@/api/client";
import { Field, SelectBox, inputClass } from "@/components/Field";
import {
  AS_OF,
  DATA_FROM,
  PRESETS,
  addDays,
  monthKey,
  quarterKey,
  rangeKey,
  resolvePeriod,
  weekKey,
  weekStartsAfter,
  yearKey,
} from "@/lib/period";

type Kind = "dates" | "week" | "month" | "quarter" | "year";
const KINDS: { value: Kind; label: string }[] = [
  { value: "dates", label: "Dates" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
];
const PREFIX: Record<string, Kind> = {
  w: "week",
  m: "month",
  q: "quarter",
  y: "year",
  d: "dates",
};
export const kindOf = (key: string): Kind =>
  key[1] === ":" ? PREFIX[key[0]!]! : "dates";

/** What each kind of period starts on. */
const STARTS: Record<Kind, string> = {
  dates: "t12",
  week: weekKey(`${AS_OF.slice(0, 7)}-01`, 1),
  month: monthKey(AS_OF.slice(0, 7)),
  quarter: quarterKey(2026, 4),
  year: yearKey(2026),
};

// The data window's months, newest first, up to the end of the current quarter.
const MONTHS = Array.from({ length: 26 }, (_, i) =>
  new Date(Date.UTC(2026, 11 - i, 1)).toISOString().slice(0, 7),
);
const QUARTERS = [2026, 2025].flatMap((year) =>
  [4, 3, 2, 1].map((q) => quarterKey(year, q)),
);
const YEARS = [2026, 2025, 2024].map(yearKey);

/** The periods the static demo has prepared (scripts/export_snapshot.py). */
export const SNAPSHOT_PERIODS = [
  "t12",
  "q:2026-4",
  "q:2026-3",
  "m:2026-10",
  "sep2026",
  "y2025",
  "all",
];

const option = (key: string) => ({
  value: key,
  label: resolvePeriod(key)!.label,
});

/**
 * One period control: dates by default, switchable to week, month, quarter or year. Whatever is
 * picked becomes a start and an end date (owner, 2026-11-27).
 */
export function PeriodPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  if (SNAPSHOT)
    return (
      <SelectBox
        label="Period"
        value={value}
        options={SNAPSHOT_PERIODS.map(option)}
        onChange={onChange}
      />
    );

  const kind = kindOf(value);
  const now = resolvePeriod(value)!;
  const week = /^w:([\d-]+):(\d+)$/.exec(value);
  const custom = value.startsWith("d:");
  const from = now.from ?? DATA_FROM;
  const to = now.to ?? AS_OF;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <SelectBox
        label="Period"
        value={kind}
        options={KINDS}
        onChange={(k) => onChange(STARTS[k as Kind])}
      />
      {kind === "dates" && (
        <>
          <SelectBox
            label="Range"
            value={custom ? "custom" : value}
            options={[
              ...Object.keys(PRESETS).map(option),
              { value: "custom", label: "Custom" },
            ]}
            onChange={(k) => onChange(k === "custom" ? rangeKey(from, to) : k)}
          />
          {custom && (
            <>
              <Field label="Start">
                <input
                  type="date"
                  className={inputClass}
                  value={from}
                  max={to}
                  onChange={(e) => {
                    const next = rangeKey(e.target.value, to);
                    if (resolvePeriod(next)) onChange(next);
                  }}
                />
              </Field>
              <Field label="End">
                <input
                  type="date"
                  className={inputClass}
                  value={to}
                  min={from}
                  onChange={(e) => {
                    const next = rangeKey(from, e.target.value);
                    if (resolvePeriod(next)) onChange(next);
                  }}
                />
              </Field>
            </>
          )}
        </>
      )}
      {week && (
        <>
          <Field label="Week 1 starts">
            <input
              type="date"
              className={inputClass}
              value={week[1]}
              min={DATA_FROM}
              max={AS_OF}
              onChange={(e) => {
                const next = weekKey(e.target.value, 1);
                if (resolvePeriod(next)) onChange(next);
              }}
            />
          </Field>
          <SelectBox
            label="Week"
            value={value}
            options={Array.from(
              { length: Math.max(weekStartsAfter(week[1]!), Number(week[2])) },
              (_, i) => {
                const start = addDays(week[1]!, i * 7);
                const key = weekKey(week[1]!, i + 1);
                const p = resolvePeriod(key)!;
                return {
                  value: key,
                  label: `${p.label}${start <= AS_OF && p.partial ? " (part week)" : ""}`,
                };
              },
            )}
            onChange={onChange}
          />
        </>
      )}
      {kind === "month" && (
        <SelectBox
          label="Month"
          value={value}
          options={MONTHS.map((m) => option(monthKey(m)))}
          onChange={onChange}
        />
      )}
      {kind === "quarter" && (
        <SelectBox
          label="Quarter"
          value={value}
          options={QUARTERS.map(option)}
          onChange={onChange}
        />
      )}
      {kind === "year" && (
        <SelectBox
          label="Year"
          value={value}
          options={YEARS.map(option)}
          onChange={onChange}
        />
      )}
    </div>
  );
}

/** The names a demo reader looks for, beside the dates they stand for. */
const NAMES: Record<string, string> = {
  "q:2026-4": "This quarter",
  "q:2026-3": "Last quarter",
  "m:2026-10": "This month",
  sep2026: "Last month",
};

/** The page's period as one list; other dates, weeks and years sit under "Filters". */
export function QuickPeriod({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  const keys = SNAPSHOT_PERIODS.includes(value)
    ? SNAPSHOT_PERIODS
    : [value, ...SNAPSHOT_PERIODS];
  return (
    <SelectBox
      label="Period"
      name="quick_period"
      value={value}
      options={keys.map((k) => ({
        value: k,
        label: NAMES[k]
          ? `${NAMES[k]} · ${resolvePeriod(k)!.label}`
          : resolvePeriod(k)!.label,
      }))}
      onChange={onChange}
    />
  );
}

import { useState } from "react";
import type { Row } from "@/api/useCard";
import { cap, num, plural } from "@/insights/common";
import { currency, percent } from "@/lib/format";

// Won is money in (the actual colour); open stages are projection, greener the nearer to closing.
const COLOR: Record<string, string> = {
  won: "var(--chart-1)",
  negotiation: "var(--status-good)",
  proposal: "color-mix(in oklab, var(--status-good) 75%, var(--card))",
  qualified: "color-mix(in oklab, var(--status-good) 55%, var(--card))",
  discovery: "color-mix(in oklab, var(--status-good) 35%, var(--card))",
};
const label = (part: unknown) => (part === "won" ? "Closed won" : cap(part));

/** One bar split into the parts of the forecast, with each part's value and share listed. */
export function CompositionBar({ rows }: { rows: Row[] }) {
  const [on, setOn] = useState<string | null>(null);
  const total = num(rows[0]?.forecast_usd);
  const dim = (part: string) => (on && on !== part ? "opacity-40" : "");
  const describe = (r: Row) =>
    `${label(r.part)}: ${currency(r.value_usd)}, ${percent(r.share ?? 0)} of the forecast, ${plural(num(r.deals), "deal")}`;
  return (
    <div onMouseLeave={() => setOn(null)}>
      <div
        className="flex h-10 gap-0.5 overflow-hidden rounded-md bg-foreground/10"
        role="img"
        aria-label={`Forecast of ${currency(total)}. ${rows.map(describe).join(". ")}`}
      >
        {rows
          .filter((r) => num(r.value_usd) > 0)
          .map((r) => (
            <div
              key={String(r.part)}
              title={describe(r)}
              onMouseEnter={() => setOn(String(r.part))}
              className={`min-w-0.5 transition-opacity ${dim(String(r.part))}`}
              style={{
                flexGrow: num(r.value_usd),
                flexBasis: 0,
                background: COLOR[String(r.part)],
              }}
            />
          ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {rows.map((r) => (
          <li
            key={String(r.part)}
            onMouseEnter={() => setOn(String(r.part))}
            className={`rounded-lg border px-3 py-2 transition-opacity ${dim(String(r.part))}`}
          >
            <span className="flex items-center gap-1.5 text-xs text-ink-secondary">
              <span
                className="size-2.5 shrink-0 rounded-sm"
                style={{ background: COLOR[String(r.part)] }}
                aria-hidden
              />
              {label(r.part)}
            </span>
            <span className="mt-1 block text-lg font-semibold">
              {currency(r.value_usd)}
            </span>
            <span className="block text-xs text-muted-foreground">
              {percent(r.share ?? 0)} · {plural(num(r.deals), "deal")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

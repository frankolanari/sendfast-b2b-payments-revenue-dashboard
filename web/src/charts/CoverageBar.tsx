import type { Row } from "@/api/useCard";
import { currency, toNumber } from "@/lib/format";
import { judged, num } from "@/insights/common";
import { multiple } from "@/insights/goals";

/**
 * On-time open pipeline against what is left to win, on one bar: the part needed to reach the target,
 * then what is beyond it. Short of it, the missing part is outlined.
 */
export function CoverageBar({ row }: { row: Row }) {
  const open = num(row.open_usd);
  const left = toNumber(row.remaining_usd);
  const excess = num(row.excess_usd);
  const short = num(row.shortfall_usd);
  const met = Boolean(row.is_target_met);
  const needed = left === null ? 0 : Math.min(open, left);
  const all =
    left === null
      ? [
          {
            key: "open",
            label: "On-time open pipeline",
            value: open,
            style: "bg-(--status-good)",
          },
        ]
      : [
          {
            key: "needed",
            label: "Covers what is left to win",
            value: needed,
            style: "bg-(--status-good)",
          },
          {
            key: "excess",
            label: "Open beyond what is left to win",
            value: excess,
            style: "bg-(--status-good)/45",
          },
          {
            key: "short",
            label: "Not covered",
            value: short,
            style: "border-2 border-dashed border-muted-foreground",
          },
        ];
  // Nothing to draw for an empty part.
  const parts = all.filter((p) => p.value > 0);
  const figures: [string, string][] = [
    ["On-time open pipeline", currency(open)],
    ["Left to win", left === null ? "–" : currency(left)],
    ["Coverage", met ? "Met" : multiple(row.coverage)],
    ["Needed", judged(row) ? multiple(row.coverage_needed) : "–"],
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {figures.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="text-xl font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div
        className="mt-6 flex h-10 gap-0.5"
        role="img"
        aria-label={`${parts.map((p) => `${p.label} ${currency(p.value)}`).join(", ") || "No on-time open pipeline"}`}
      >
        {parts.length ? (
          parts.map((p) => (
            <div
              key={p.key}
              title={`${p.label}: ${currency(p.value)}`}
              className={`min-w-0.5 rounded-sm ${p.style}`}
              style={{ flexGrow: p.value, flexBasis: 0 }}
            />
          ))
        ) : (
          <div className="flex-1 rounded-sm bg-foreground/10" />
        )}
      </div>
      <ul className="mt-3 flex flex-col gap-1 text-xs">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <span className={`size-3 rounded-sm ${p.style}`} aria-hidden />
            <span className="text-muted-foreground">{p.label}</span>
            <span className="ml-auto font-medium">{currency(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

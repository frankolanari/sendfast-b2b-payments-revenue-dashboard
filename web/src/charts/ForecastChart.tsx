import { scaleBand, scaleLinear } from "d3-scale";
import { useState } from "react";
import type { Row } from "@/api/useCard";
import { currency, month, toNumber } from "@/lib/format";
import { TooltipBody } from "./TooltipBody";
import { useWidth } from "./useWidth";

const HEIGHT = 300;
const MARGIN = { top: 12, right: 8, bottom: 28, left: 64 };
/** Above this many months, axis labels thin to fit. */
const MAX_LABELS = 8;

const SERIES = [
  { key: "won_usd", label: "Won", color: "var(--chart-1)" },
  { key: "weighted_usd", label: "Weighted pipeline", color: "var(--chart-2)" },
  { key: "target_usd", label: "Target", color: "var(--foreground)" },
  {
    key: "won_year_before_usd",
    label: "Won a year earlier",
    color: "var(--chart-neutral-bar)",
  },
] as const;

/**
 * Each month: won and weighted pipeline stacked as one bar, the target as a line across it, and
 * what was won in the same month a year earlier as a dot.
 */
export function ForecastChart({ rows }: { rows: Row[] }) {
  const [ref, WIDTH] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const v = (r: Row, k: string) => toNumber(r[k]) ?? 0;
  const x = scaleBand<number>()
    .domain(rows.map((_, i) => i))
    .range([MARGIN.left, WIDTH - MARGIN.right])
    .padding(0.35);
  const top = Math.max(
    1,
    ...rows.map((r) =>
      Math.max(
        v(r, "won_usd") + v(r, "weighted_usd"),
        v(r, "target_usd"),
        v(r, "won_year_before_usd"),
      ),
    ),
  );
  const y = scaleLinear()
    .domain([0, top])
    .nice(4)
    .range([HEIGHT - MARGIN.bottom, MARGIN.top]);
  const every = Math.ceil(
    rows.length / Math.max(1, Math.min(MAX_LABELS, Math.floor(WIDTH / 90))),
  );
  const hit = active === null ? undefined : rows[active];

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
      <svg
        width={WIDTH}
        height={HEIGHT}
        role="group"
        aria-label="Won and weighted pipeline by month, with target and last year"
      >
        {y.ticks(4).map((t) => (
          <g key={t}>
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--chart-grid)"
            />
            <text
              x={MARGIN.left - 8}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-muted-foreground text-xs"
            >
              {currency(t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const left = x(i)!;
          const width = x.bandwidth();
          const won = v(r, "won_usd");
          const weighted = v(r, "weighted_usd");
          const target = toNumber(r.target_usd);
          return (
            <g
              key={String(r.month)}
              tabIndex={0}
              role="img"
              aria-label={`${month(r.month)}: ${SERIES.map((s) => `${s.label} ${currency(r[s.key])}`).join(", ")}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              opacity={active === null || active === i ? 1 : 0.55}
              className="outline-none"
            >
              <rect
                x={x(i)! - (x.step() - width) / 2}
                y={MARGIN.top}
                width={x.step()}
                height={HEIGHT - MARGIN.top - MARGIN.bottom}
                fill="transparent"
              />
              <rect
                x={left}
                y={y(won)}
                width={width}
                height={y(0) - y(won)}
                fill="var(--chart-1)"
              />
              <rect
                x={left}
                y={y(won + weighted)}
                width={width}
                height={y(0) - y(weighted)}
                fill="var(--chart-2)"
              />
              {target !== null && (
                <line
                  x1={left - width * 0.15}
                  x2={left + width * 1.15}
                  y1={y(target)}
                  y2={y(target)}
                  stroke="var(--foreground)"
                  strokeWidth={3}
                />
              )}
              <circle
                cx={left + width / 2}
                cy={y(v(r, "won_year_before_usd"))}
                r={5}
                fill="var(--chart-neutral-bar)"
                stroke="var(--chart-background)"
                strokeWidth={2}
              />
              {i % every === 0 && (
                <text
                  x={left + width / 2}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground text-xs"
                >
                  {month(r.month)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hit && (
        <div
          className={`pointer-events-none absolute top-2 rounded-lg border bg-popover shadow-lg ${
            active! < rows.length / 2 ? "right-2" : "left-20"
          }`}
        >
          <TooltipBody
            title={month(hit.month)}
            total={currency(v(hit, "won_usd") + v(hit, "weighted_usd"))}
            rows={SERIES.map((s) => ({
              color: s.color,
              label: s.label,
              value: currency(hit[s.key]),
            }))}
          />
        </div>
      )}
      <ul
        className="mt-3 flex flex-wrap gap-4 text-xs text-ink-secondary"
        aria-label="Legend"
      >
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span
              className={
                s.key === "target_usd" ? "h-0.5 w-4" : "size-2.5 rounded-full"
              }
              style={{ background: s.color }}
            />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

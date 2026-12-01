import { scaleLinear, scaleUtc } from "d3-scale";
import { line } from "d3-shape";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Row } from "@/api/useCard";
import { currency, day, toNumber } from "@/lib/format";
import { TooltipBody } from "./TooltipBody";
import { useWidth } from "./useWidth";

const HEIGHT = 320;
const MARGIN = { top: 24, right: 12, bottom: 28, left: 64 };
/** Room one date label needs along the axis, in px. */
const LABEL_ROOM = 90;

const SERIES = [
  {
    key: "actual_usd",
    label: "Actual (closed won)",
    color: "var(--chart-1)",
    width: 2.5,
    dash: undefined,
  },
  {
    key: "forecast_usd",
    label: "Weighted forecast (won + weighted pipeline)",
    color: "var(--status-good)",
    width: 2.5,
    dash: "7 5",
  },
  {
    key: "target_usd",
    label: "Target",
    color: "var(--muted-foreground)",
    width: 1.5,
    dash: undefined,
  },
] as const;

const time = (v: unknown) => new Date(String(v));

/**
 * Money added up day by day: what was won (solid), where it is heading (dashed, from the as-of
 * date) and the target. The shaded side of the as-of line is projection.
 */
export function CumulativeChart({ rows }: { rows: Row[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  if (!rows.length) return null;

  const x = scaleUtc()
    .domain([time(rows[0]!.day), time(rows[rows.length - 1]!.day)])
    .range([MARGIN.left, width - MARGIN.right]);
  const top = Math.max(
    1,
    ...rows.flatMap((r) => SERIES.map((s) => toNumber(r[s.key]) ?? 0)),
  );
  const y = scaleLinear()
    .domain([0, top])
    .nice(4)
    .range([HEIGHT - MARGIN.bottom, MARGIN.top]);
  const path = (key: string) =>
    line<Row>()
      .defined((r) => toNumber(r[key]) !== null)
      .x((r) => x(time(r.day)))
      .y((r) => y(toNumber(r[key])!))(rows) ?? undefined;

  const asOf = time(rows[0]!.as_of_date);
  const [from, to] = x.domain() as [Date, Date];
  const asOfInside = asOf >= from && asOf < to;
  const ticks = x.ticks(
    Math.max(2, Math.min(rows.length, Math.floor(width / LABEL_ROOM))),
  );
  const long = to.getTime() - from.getTime() > 120 * 86_400_000;
  const tick = new Intl.DateTimeFormat("en-US", {
    month: "short",
    ...(long ? { year: "2-digit" } : { day: "numeric" }),
    timeZone: "UTC",
  });

  const nearest = (px: number) => {
    const at = x.invert(px).getTime();
    let best = 0;
    rows.forEach((r, i) => {
      if (
        Math.abs(time(r.day).getTime() - at) <
        Math.abs(time(rows[best]!.day).getTime() - at)
      )
        best = i;
    });
    return best;
  };
  const move = (e: PointerEvent<SVGSVGElement>) =>
    setActive(
      nearest(e.clientX - e.currentTarget.getBoundingClientRect().left),
    );
  const step = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setActive((i) =>
      Math.min(rows.length - 1, Math.max(0, (i ?? rows.length - 1) + by)),
    );
  };
  const hit = active === null ? undefined : rows[active];
  const hitX = hit ? x(time(hit.day)) : 0;

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        role="group"
        aria-label="Cumulative actual, weighted forecast and target by day. Use the arrow keys to read each day."
        tabIndex={0}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setActive(null)}
        onKeyDown={step}
        onBlur={() => setActive(null)}
        className="touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {asOfInside && (
          <rect
            x={x(asOf)}
            y={MARGIN.top}
            width={x(to) - x(asOf)}
            height={HEIGHT - MARGIN.top - MARGIN.bottom}
            fill="var(--foreground)"
            opacity={0.04}
          />
        )}
        {y.ticks(4).map((t) => (
          <g key={t}>
            <line
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border)"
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
        {ticks.map((t) => (
          <text
            key={t.getTime()}
            x={x(t)}
            y={HEIGHT - 8}
            textAnchor={
              x(t) > width - 40
                ? "end"
                : x(t) < MARGIN.left + 24
                  ? "start"
                  : "middle"
            }
            className="fill-muted-foreground text-xs"
          >
            {tick.format(t)}
          </text>
        ))}
        {asOfInside && (
          <g>
            <line
              x1={x(asOf)}
              x2={x(asOf)}
              y1={MARGIN.top}
              y2={HEIGHT - MARGIN.bottom}
              stroke="var(--muted-foreground)"
              strokeDasharray="2 3"
            />
            <text
              x={x(asOf)}
              y={12}
              textAnchor={x(asOf) > width - 160 ? "end" : "middle"}
              className="fill-muted-foreground text-xs"
            >
              Data to {day(rows[0]!.as_of_date)}
            </text>
          </g>
        )}
        {[...SERIES].reverse().map((s) => (
          <path
            key={s.key}
            d={path(s.key)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeDasharray={s.dash}
            strokeLinejoin="round"
          />
        ))}
        {/* A single day has no line to draw: show its points. */}
        {(rows.length === 1 || hit) &&
          SERIES.map((s) => {
            const row = hit ?? rows[0]!;
            const v = toNumber(row[s.key]);
            return v === null ? null : (
              <circle
                key={s.key}
                cx={x(time(row.day))}
                cy={y(v)}
                r={4}
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={2}
              />
            );
          })}
        {hit && (
          <line
            x1={hitX}
            x2={hitX}
            y1={MARGIN.top}
            y2={HEIGHT - MARGIN.bottom}
            stroke="var(--foreground)"
            opacity={0.35}
          />
        )}
      </svg>
      <div aria-live="polite">
        {hit && (
          <div
            className={`pointer-events-none absolute top-8 rounded-lg border bg-popover shadow-lg ${
              hitX > width / 2 ? "left-20" : "right-3"
            }`}
          >
            <TooltipBody
              title={day(hit.day)}
              rows={SERIES.filter((s) => toNumber(hit[s.key]) !== null).map(
                (s) => ({
                  color: s.color,
                  label: s.label,
                  value: currency(hit[s.key]),
                }),
              )}
            />
          </div>
        )}
      </div>
      <ul
        className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-secondary"
        aria-label="Legend"
      >
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <svg width={24} height={8} aria-hidden>
              <line
                x1={0}
                x2={24}
                y1={4}
                y2={4}
                stroke={s.color}
                strokeWidth={s.width}
                strokeDasharray={s.dash}
              />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

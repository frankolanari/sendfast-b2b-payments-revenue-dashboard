import { Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { docsData } from "./docs.generated";
import {
  clampZoom,
  describeEdge,
  edgeD,
  HEAD_H,
  overviewLayout,
  zoomRange,
  ROW_H,
  type FocusCard,
} from "./graph";
import { byId, TablePanel } from "./TablePanel";

const LAYER_BAR: Record<string, string> = {
  staging: "fill-chart-1",
  intermediate: "fill-chart-3",
  mart: "fill-chart-2",
};

const SIDE_MIN = 260;
const SIDE_DEFAULT = 320;

/**
 * The whole model's relationships: every table that has a join, with a line between the key
 * columns. Hover a table to light up its joins; click it to pin that, so the page can be scrolled
 * and the relationships inspected without the highlight moving. Click it again to let go. The
 * expand button fills the screen.
 */
export function ModelView({
  selected: pinned,
  onSelect,
  onOpenMetric,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
  onOpenMetric: (name: string) => void;
}) {
  const [full, setFull] = useState(false);
  // Click pins a table; clicking the pinned one lets it go.
  const pin = (id: string) => onSelect(id === pinned ? null : id);
  const [hover, setHover] = useState<string | null>(null);
  // The line under the pointer, and where, for its tooltip.
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(
    null,
  );
  const [more, setMore] = useState<ReadonlySet<string>>(new Set());
  const [box, setBox] = useState({ w: 0, h: 0 });
  // null: the starting zoom. Otherwise what the reader chose, kept inside the range.
  const [zoom, setZoom] = useState<number | null>(null);
  const anchorRef = useRef<{
    cx: number;
    cy: number;
    px: number;
    py: number;
  } | null>(null);
  const dragged = useRef(false);
  // The side panel's width: dragged from its left edge, remembered between visits.
  const grid = useRef<HTMLDivElement>(null);
  const [sideW, setSideW] = useState(() => {
    const saved = Number(window.localStorage.getItem("docs.sideWidth"));
    return saved >= SIDE_MIN ? saved : SIDE_DEFAULT;
  });
  const limitSide = (w: number) => {
    const total = grid.current?.clientWidth ?? 1200;
    return Math.round(
      Math.min(Math.max(w, SIDE_MIN), Math.max(SIDE_MIN, total * 0.7)),
    );
  };
  const setSide = (w: number) => {
    const next = limitSide(w);
    setSideW(next);
    window.localStorage.setItem("docs.sideWidth", String(next));
  };
  const scroller = useRef<HTMLDivElement>(null);

  const layout = useMemo(
    () => overviewLayout(docsData.nodes, docsData.joins, more),
    [more],
  );
  // The pinned table holds the highlight; otherwise it follows the pointer.
  const anchor = pinned ?? hover;
  const shownNode = byId.get(anchor ?? "") ?? null;
  // What stays in view: that table and what it joins. Everything else fades back.
  const near = useMemo(() => {
    if (!anchor) return null;
    const ids = new Set<string>([anchor]);
    for (const e of layout.edges) {
      if (e.from === anchor) ids.add(e.to);
      if (e.to === anchor) ids.add(e.from);
    }
    return ids;
  }, [anchor, layout]);

  // Esc lets go of the pin, or leaves full screen. The page is not scrolled behind full screen.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement)?.closest?.("input"))
        return;
      if (full) setFull(false);
      else if (pinned) onSelect(null);
    };
    window.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    if (full) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [full, pinned, onSelect]);

  // The window's size sets the zoom limits.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  const range = useMemo(
    () => zoomRange(layout.width, layout.height, box.w, box.h),
    [layout.width, layout.height, box.w, box.h],
  );
  const scale = box.w ? clampZoom(zoom ?? range.initial, range) : 1;
  const atMin = scale <= range.min + 1e-6;
  const atMax = scale >= range.max - 1e-6;

  // Zoom, keeping the point under the cursor (or the middle of the window) where it is.
  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    const el = scroller.current;
    const target = clampZoom(next, range);
    if (el) {
      const r = el.getBoundingClientRect();
      const px = at ? at.x - r.left : el.clientWidth / 2;
      const py = at ? at.y - r.top : el.clientHeight / 2;
      anchorRef.current = {
        cx: (el.scrollLeft + px) / scale,
        cy: (el.scrollTop + py) / scale,
        px,
        py,
      };
    }
    setZoom(target);
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchorRef.current;
    anchorRef.current = null;
    if (!el || !a) return;
    el.scrollLeft = a.cx * scale - a.px;
    el.scrollTop = a.cy * scale - a.py;
  }, [scale]);
  // Always the latest, for the listeners below.
  const zoomRef = useRef({ zoomTo, scale });
  zoomRef.current = { zoomTo, scale };

  // Pinch on a trackpad (it arrives as Ctrl+wheel) zooms; a plain wheel scrolls as usual.
  // Dragging the empty canvas moves it. + and - zoom, 0 returns to the start.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const { zoomTo: to, scale: now } = zoomRef.current;
      to(now * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { zoomTo: to, scale: now } = zoomRef.current;
      if (e.key === "+" || e.key === "=") to(now * 1.25);
      else if (e.key === "-") to(now / 1.25);
      else if (e.key === "0") setZoom(null);
    };
    window.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scroller.current;
    const t = e.target as Element;
    if (!el || e.button !== 0 || e.pointerType !== "mouse") return;
    if (t.closest("[role=button], [pointer-events=stroke]")) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const left0 = el.scrollLeft;
    const top0 = el.scrollTop;
    dragged.current = false;
    const move = (m: PointerEvent) => {
      if (Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) > 4)
        dragged.current = true;
      el.scrollLeft = left0 - (m.clientX - x0);
      el.scrollTop = top0 - (m.clientY - y0);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const toggle = (id: string) =>
    setMore((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const press = (action: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      action();
    }
  };

  // A plain function, not a component: a component defined here would remount on every hover.
  const card = (c: FocusCard) => {
    const node = byId.get(c.id)!;
    const isPinned = pinned === c.id;
    const faded = near !== null && !near.has(c.id);
    const isHover = !pinned && hover === c.id;
    const keys = new Set(
      layout.edges.flatMap((e) => {
        if (!e.columns) return [];
        return e.from === c.id
          ? [e.columns[0]]
          : e.to === c.id
            ? [e.columns[1]]
            : [];
      }),
    );
    return (
      <g
        key={c.id}
        transform={`translate(${c.x},${c.y})`}
        onMouseEnter={() => setHover(c.id)}
        onMouseLeave={() => setHover(null)}
        className={`transition-opacity duration-200 ${faded ? "opacity-25" : ""}`}
      >
        {isPinned && (
          // a soft halo, so the pinned table reads at a glance
          <rect
            x={-5}
            y={-5}
            width={c.w + 10}
            height={c.h + 10}
            rx={12}
            strokeWidth={3}
            className="fill-none stroke-brand-accent opacity-25"
          />
        )}
        <rect
          width={c.w}
          height={c.h}
          rx={8}
          className={`fill-card ${
            isPinned
              ? "stroke-brand-accent"
              : isHover
                ? "stroke-brand-accent opacity-100"
                : near
                  ? "stroke-brand-accent/40"
                  : "stroke-border"
          }`}
          strokeWidth={isPinned ? 2.5 : isHover ? 1.5 : 1}
        />
        <g
          role="button"
          tabIndex={0}
          aria-pressed={isPinned}
          aria-label={isPinned ? `${c.id}, pinned` : `Pin ${c.id}`}
          onClick={() => pin(c.id)}
          onKeyDown={press(() => pin(c.id))}
          onFocus={() => setHover(c.id)}
          onBlur={() => setHover(null)}
          className="cursor-pointer outline-none"
        >
          <rect
            width={c.w}
            height={HEAD_H}
            rx={8}
            className="fill-foreground/5"
          />
          <rect
            width={4}
            height={HEAD_H}
            rx={2}
            className={LAYER_BAR[node.layer]}
          />
          <text
            x={14}
            y={HEAD_H / 2 + 4}
            className="fill-foreground text-xs font-medium"
          >
            {c.id}
          </text>
        </g>
        {c.rows.map((name, i) => {
          const col = node.columns.find((x) => x.name === name)!;
          const tag =
            col.key === "primary" ? "PK" : col.key === "foreign" ? "FK" : null;
          return (
            <g key={name} transform={`translate(0,${HEAD_H + i * ROW_H})`}>
              {keys.has(name) && (
                <rect
                  width={c.w}
                  height={ROW_H}
                  className="fill-brand-accent/15"
                />
              )}
              <text
                x={14}
                y={ROW_H / 2 + 4}
                className="fill-foreground font-mono text-[0.6875rem]"
              >
                {name}
                {tag && (
                  <tspan
                    dx={6}
                    className="fill-muted-foreground text-[0.5625rem]"
                  >
                    {tag}
                  </tspan>
                )}
              </text>
              <text
                x={c.w - 12}
                y={ROW_H / 2 + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[0.625rem]"
              >
                {col.type}
              </text>
            </g>
          );
        })}
        {c.hidden > 0 && (
          <g
            role="button"
            tabIndex={0}
            aria-label={`Show ${c.hidden} more columns of ${c.id}`}
            transform={`translate(0,${HEAD_H + c.rows.length * ROW_H})`}
            onClick={() => toggle(c.id)}
            onKeyDown={press(() => toggle(c.id))}
            className="cursor-pointer outline-none"
          >
            <rect width={c.w} height={ROW_H} className="fill-transparent" />
            <text
              x={14}
              y={ROW_H / 2 + 4}
              className="fill-muted-foreground text-[0.6875rem]"
            >
              + {c.hidden} more columns
            </text>
          </g>
        )}
        {more.has(c.id) && (
          <g
            role="button"
            tabIndex={0}
            aria-label={`Show fewer columns of ${c.id}`}
            transform={`translate(${c.w - 70},0)`}
            onClick={() => toggle(c.id)}
            onKeyDown={press(() => toggle(c.id))}
            className="cursor-pointer outline-none"
          >
            <text
              x={0}
              y={HEAD_H / 2 + 4}
              className="fill-muted-foreground text-[0.625rem]"
            >
              show less
            </text>
          </g>
        )}
      </g>
    );
  };

  // A plain function, not a component, like card(): the tooltip follows the pointer.
  const edgeTip = (t: { i: number; x: number; y: number }) => {
    const info = describeEdge(
      layout.edges[t.i],
      docsData.nodes,
      docsData.joins,
    );
    const left = Math.max(8, Math.min(t.x + 14, window.innerWidth - 320));
    const top = Math.max(8, Math.min(t.y + 16, window.innerHeight - 150));
    const kinds = {
      "many-to-one": "Many to one",
      "one-to-one": "One to one",
      "many-to-many": "Many to many",
    } as const;
    return (
      <div
        role="tooltip"
        style={{ left, top }}
        className="pointer-events-none fixed z-50 w-72 rounded-lg border bg-card p-3 text-sm shadow-lg"
      >
        <>
          <p className="font-display text-base tracking-tight">
            {kinds[info.cardinality!]}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {info.from.side === "many" ? "*" : "1"} :{" "}
              {info.to.side === "many" ? "*" : "1"}
            </span>
          </p>
          <p className="mt-2 break-all font-mono text-xs">
            {info.from.table}.{info.from.column}
          </p>
          <p className="font-mono text-xs text-brand-accent">
            &darr; points to
          </p>
          <p className="break-all font-mono text-xs">
            {info.to.table}.{info.to.column}
          </p>
          <p className="mt-2 text-xs text-ink-secondary">
            {info.cardinality === "many-to-one"
              ? `Many ${info.from.table} rows can share one ${info.to.table} row.`
              : info.cardinality === "one-to-one"
                ? `Each ${info.from.table} row matches at most one ${info.to.table} row.`
                : `Rows on both sides can repeat.`}
          </p>
          {info.source && (
            <p className="mt-2 text-xs text-muted-foreground">
              Declared in: {info.source}
            </p>
          )}
        </>
      </div>
    );
  };

  const hint =
    "Hover a table to light up its joins. Click one to pin it, then scroll and explore; click it again to let go. Highlighted columns are the join keys.";

  return (
    <div
      role="region"
      aria-label="Data model"
      className={
        full
          ? "fixed inset-0 z-40 flex flex-col bg-background"
          : "flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card lg:h-[calc(100vh-13rem)] lg:min-h-[34rem]"
      }
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {pinned ? "Pinned" : "Whole model"}
          </p>
          <h2 className="truncate font-display text-xl tracking-tight">
            {pinned ?? "Relationships"}
          </h2>
        </div>
        {pinned && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="rounded-lg border bg-card px-2.5 py-1 text-sm text-ink-secondary hover:text-foreground"
          >
            Unpin
          </button>
        )}
        <p className="hidden max-w-xl text-xs text-muted-foreground xl:block">
          {hint}
        </p>
        <button
          type="button"
          onClick={() => setFull((f) => !f)}
          aria-label={full ? "Leave full screen" : "Expand to full screen"}
          title={full ? "Leave full screen (Esc)" : "Expand to full screen"}
          className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
        >
          {full ? (
            <Minimize2 className="size-4" aria-hidden />
          ) : (
            <Maximize2 className="size-4" aria-hidden />
          )}
          {full ? "Close" : "Expand"}
        </button>
      </header>

      <div
        ref={grid}
        style={{ "--side-w": `${sideW}px` } as React.CSSProperties}
        className="relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_var(--side-w)]"
      >
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the side panel"
          aria-valuenow={sideW}
          aria-valuemin={SIDE_MIN}
          tabIndex={0}
          title="Drag to resize (double-click to reset)"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            e.preventDefault();
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const r = grid.current!.getBoundingClientRect();
            setSide(r.right - e.clientX);
          }}
          onDoubleClick={() => setSide(SIDE_DEFAULT)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setSide(sideW + 24);
            else if (e.key === "ArrowRight") setSide(sideW - 24);
            else return;
            e.preventDefault();
          }}
          style={{ right: "var(--side-w)" }}
          className="absolute inset-y-0 z-10 hidden w-2 translate-x-1/2 cursor-col-resize touch-none lg:block hover:bg-brand-accent/30 focus-visible:bg-brand-accent/40 focus-visible:outline-none"
        />
        <div className="relative min-h-0">
          <div
            ref={scroller}
            onPointerDown={startDrag}
            className="h-full max-h-[70vh] cursor-grab overflow-auto p-3 active:cursor-grabbing sm:p-6 sm:active:cursor-grabbing lg:max-h-none"
          >
            <svg
              width={(layout.width + 8) * scale}
              height={(layout.height + 8) * scale}
              viewBox={`-4 -4 ${layout.width + 8} ${layout.height + 8}`}
              role="group"
              aria-label="Model relationships"
              onClick={(e) => {
                // the end of a drag is not a click on the background
                if (dragged.current) {
                  dragged.current = false;
                  return;
                }
                if (!(e.target as Element).closest("[role=button]"))
                  onSelect(null);
              }}
            >
              <defs>
                <marker
                  id="focus-arrow"
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path
                    d="M0,0 L8,4 L0,8 z"
                    className="fill-muted-foreground"
                  />
                </marker>
                <marker
                  id="focus-arrow-on"
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path
                    d="M0,0 L8,4 L0,8 z"
                    className="fill-brand-accent opacity-60"
                  />
                </marker>
              </defs>
              {layout.labels?.map((l) => (
                <text
                  key={l.text + l.x + l.y}
                  x={l.x}
                  y={l.y}
                  className={
                    l.section
                      ? "fill-foreground font-display text-lg"
                      : "fill-muted-foreground text-xs uppercase tracking-wider"
                  }
                >
                  {l.text}
                </text>
              ))}
              <g fill="none">
                {layout.edges.map((e, i) => {
                  const lit = tip?.i === i;
                  const touches =
                    anchor !== null && (e.from === anchor || e.to === anchor);
                  const quiet = near !== null && !touches && !lit;
                  const on = lit || touches;
                  const info = describeEdge(e, docsData.nodes, docsData.joins);
                  const glyph = (side?: "one" | "many") =>
                    side === "many" ? "*" : "1";
                  // Power BI style ends: 1 where the column is a key, * where it repeats.
                  const ends =
                    info.kind === "join"
                      ? ([
                          [
                            info.from.side,
                            e.reversed ? e.x2 : e.x1,
                            e.reversed ? e.y2 : e.y1,
                          ],
                          [
                            info.to.side,
                            e.reversed ? e.x1 : e.x2,
                            e.reversed ? e.y1 : e.y2,
                          ],
                        ] as const)
                      : [];
                  return (
                    <g key={`${e.from}>${e.to}>${e.columns?.join("=") ?? i}`}>
                      <path
                        d={edgeD(e)}
                        strokeWidth={lit ? 2 : on ? 1.5 : 1.25}
                        markerEnd={`url(#${on ? "focus-arrow-on" : "focus-arrow"})`}
                        className={`transition-opacity duration-200 ${
                          lit
                            ? "stroke-brand-accent opacity-80"
                            : on
                              ? "stroke-brand-accent opacity-45"
                              : quiet
                                ? "stroke-muted-foreground opacity-10"
                                : "stroke-muted-foreground opacity-50"
                        }`}
                      />
                      {ends.map(([side, x, y], k) => {
                        const isFromEnd = k === 0;
                        const atLeft = e.arc
                          ? true
                          : isFromEnd !== !!e.reversed;
                        return (
                          <text
                            key={k}
                            x={e.arc ? x - 8 : atLeft ? x + 8 : x - 8}
                            y={y - 5}
                            textAnchor={
                              e.arc ? "end" : atLeft ? "start" : "end"
                            }
                            className={
                              on
                                ? "fill-brand-accent text-xs font-semibold opacity-70"
                                : quiet
                                  ? "fill-muted-foreground text-xs opacity-10"
                                  : "fill-muted-foreground text-xs"
                            }
                          >
                            {glyph(side)}
                          </text>
                        );
                      })}
                      {/* a wide, invisible stroke so a thin line is easy to hit */}
                      <path
                        d={edgeD(e)}
                        strokeWidth={14}
                        stroke="transparent"
                        pointerEvents="stroke"
                        className="cursor-help"
                        onMouseMove={(ev) =>
                          setTip({ i, x: ev.clientX, y: ev.clientY })
                        }
                        onMouseLeave={() => setTip(null)}
                      />
                    </g>
                  );
                })}
              </g>
              {layout.cards.map(card)}
            </svg>
            {layout.omitted && layout.omitted.length > 0 && (
              <p className="mt-4 max-w-3xl text-xs text-muted-foreground">
                Not shown, no declared joins ({layout.omitted.length}):{" "}
                {layout.omitted.join(", ")}.
              </p>
            )}
          </div>
          <div
            role="group"
            aria-label="Zoom"
            className="absolute bottom-4 right-6 flex items-center gap-0.5 rounded-lg border bg-card p-0.5 text-sm shadow-sm"
          >
            <button
              type="button"
              onClick={() => zoomTo(scale / 1.25)}
              disabled={atMin}
              aria-label="Zoom out"
              title="Zoom out (-)"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setZoom(null)}
              aria-label="Reset zoom"
              title="Reset zoom (0)"
              className="min-w-12 rounded-md px-1.5 py-1 text-xs tabular-nums text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomTo(scale * 1.25)}
              disabled={atMax}
              aria-label="Zoom in"
              title="Zoom in (+)"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-foreground/10 hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <aside
          aria-label={shownNode ? `About ${shownNode.id}` : "About the model"}
          className="min-h-0 overflow-y-auto border-t p-4 lg:border-l lg:border-t-0"
        >
          {shownNode ? (
            <TablePanel
              node={shownNode}
              onSelect={(id) => onSelect(id)}
              onOpenMetric={onOpenMetric}
            />
          ) : (
            <div className="text-sm text-ink-secondary">
              <h3 className="font-display text-xl tracking-tight text-foreground">
                How the tables relate
              </h3>
              <p className="mt-2">
                {new Set(layout.edges.flatMap((e) => [e.from, e.to])).size}{" "}
                tables take part in {layout.edges.length} joins. Each line runs
                from a key column to the column it matches.
              </p>
              <p className="mt-2">
                Staging tables are grouped by source system. Below them are the
                intermediate models, which have no joins of their own, then the
                marts: dimensions in the middle, facts on either side.
              </p>
              <p className="mt-2">
                Hover a table to read about it and light up its joins. Click one
                to pin it, so you can scroll and look at its relationships;
                click it again to let go. Use &ldquo;+ more columns&rdquo; on a
                card to see all of its columns.
              </p>
            </div>
          )}
        </aside>
      </div>
      {tip && layout.edges[tip.i] && edgeTip(tip)}
    </div>
  );
}

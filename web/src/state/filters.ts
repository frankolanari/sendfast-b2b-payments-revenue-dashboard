/**
 * Filter state lives in the URL (shareable links, PLAN.md Stage 7). A page filter drives every
 * card; a chart can take its own filter and then ignores the page's until that is cleared
 * (owner, 2026-11-27). Each card receives only the parameters it accepts (the registry).
 * Periods resolve to dates over the fixed as-of date (D11): lib/period.ts.
 */
import { useSyncExternalStore } from "react";
import { cards, type CardSlug } from "@/api/cards.generated";
import { SNAPSHOT, type CardParams } from "@/api/client";
import { useCard } from "@/api/useCard";
import { isDimension, type Dimension } from "@/lib/groups";
import { AS_OF, resolvePeriod, type Period } from "@/lib/period";

export const DEFAULT_PERIOD = "t12";
/** Sales pages open on the quarter containing the as-of date. */
export const CURRENT_QUARTER = "q:2026-4";
/** Days win rate, sales cycle and deal size rest on unless told otherwise (owner, 2026-11-27). */
export const DEFAULT_BASIS = "90";

export const defaultPeriod = (path: string) =>
  ["/", "/overview", "/team"].includes(path) ? CURRENT_QUARTER : DEFAULT_PERIOD;

export interface Selection {
  /** A key lib/period.ts understands. */
  period: string;
  /** "period", or a number of days ending with the period. Absent: DEFAULT_BASIS. */
  basis?: string;
  segment?: string;
  lead_source?: string;
  owner_id?: string;
  corridor?: string;
}

export interface Filters extends Selection {
  /** Chart view choices (how a card groups its rows): kept in the URL, never sent to cards. */
  velocity_by?: Dimension;
  outcome_by?: Dimension;
  /** The group the reader focused on the outcomes chart (its key in that grouping). */
  outcome_focus?: string;
  /** The account shown on Account 360. */
  account?: string;
  /** Charts that have their own filter, by chart id. */
  charts?: Record<string, Selection>;
}
const VIEW_KEYS = ["velocity_by", "outcome_by"] as const;
export type FilterKey = "segment" | "lead_source" | "owner_id" | "corridor";
export const FILTER_KEYS: FilterKey[] = [
  "segment",
  "lead_source",
  "owner_id",
  "corridor",
];
const CHART_PREFIX = "at.";

/** The period a selection names (parsing guarantees it names one). */
export const periodOf = (f: Selection): Period =>
  resolvePeriod(f.period) ?? resolvePeriod(DEFAULT_PERIOD)!;

function parseSelection(q: URLSearchParams, fallback: string): Selection {
  const p = q.get("period");
  const out: Selection = {
    period: p && resolvePeriod(p) ? p : fallback,
  };
  const basis = q.get("basis");
  if (basis && (basis === "period" || /^[1-9]\d{0,3}$/.test(basis)))
    out.basis = basis;
  for (const k of FILTER_KEYS) {
    const v = q.get(k);
    if (v) out[k] = v;
  }
  return out;
}

function writeSelection(q: URLSearchParams, s: Selection) {
  if (s.basis && s.basis !== DEFAULT_BASIS) q.set("basis", s.basis);
  for (const k of FILTER_KEYS) if (s[k]) q.set(k, s[k]!);
}

export function parseFilters(
  search: string,
  fallback: string = DEFAULT_PERIOD,
): Filters {
  const q = new URLSearchParams(search);
  const f: Filters = parseSelection(q, fallback);
  for (const k of VIEW_KEYS) {
    const v = q.get(k);
    if (isDimension(v)) f[k] = v;
  }
  const focus = q.get("outcome_focus");
  if (focus) f.outcome_focus = focus;
  const account = q.get("account");
  if (account) f.account = account;
  for (const [key, value] of q) {
    if (!key.startsWith(CHART_PREFIX)) continue;
    const own = parseSelection(new URLSearchParams(value), fallback);
    f.charts = { ...f.charts, [key.slice(CHART_PREFIX.length)]: own };
  }
  return f;
}

export function serializeFilters(
  f: Filters,
  fallback: string = DEFAULT_PERIOD,
): string {
  const q = new URLSearchParams();
  if (f.period !== fallback) q.set("period", f.period);
  writeSelection(q, f);
  for (const k of VIEW_KEYS) if (f[k]) q.set(k, f[k]!);
  if (f.outcome_focus) q.set("outcome_focus", f.outcome_focus);
  if (f.account) q.set("account", f.account);
  for (const [id, own] of Object.entries(f.charts ?? {})) {
    // A chart's own filter is always written in full: it must not move with the page.
    const inner = new URLSearchParams({ period: own.period });
    writeSelection(inner, own);
    q.set(CHART_PREFIX + id, inner.toString());
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** What one chart is filtered by: its own filter if it has one, else the page's. */
export function chartFilters(f: Filters, chart: string): Filters {
  const own = f.charts?.[chart];
  if (!own) return f;
  const view = { ...f };
  for (const k of FILTER_KEYS) delete view[k];
  delete view.basis;
  return { ...view, ...own };
}

/** The first day of the quarter a period ends in, never past the data. */
function quarterStart(p: Period): string {
  const end = p.to && p.to < AS_OF ? p.to : AS_OF;
  const month = Math.floor((Number(end.slice(5, 7)) - 1) / 3) * 3 + 1;
  return `${end.slice(0, 4)}-${String(month).padStart(2, "0")}-01`;
}

/** The parameters one card should get: only those it accepts, only those that are set. */
export function cardParams(
  slug: CardSlug,
  f: Filters,
  extra: CardParams = {},
): CardParams {
  const accepts = new Set<string>(cards[slug].params);
  const period = periodOf(f);
  const basis = f.basis ?? DEFAULT_BASIS;
  const all: CardParams = {
    ...(period.from ? { date_from: period.from } : {}),
    ...(period.to ? { date_to: period.to } : {}),
    ...(basis !== "period" ? { basis_days: basis } : {}),
    quarter_start: quarterStart(period),
    ...Object.fromEntries(
      FILTER_KEYS.filter((k) => f[k]).map((k) => [k, f[k]!]),
    ),
    ...extra,
  };
  return Object.fromEntries(
    Object.entries(all).filter(([k]) => accepts.has(k)),
  ) as CardParams;
}

// ── URL store (no router library: history API + useSyncExternalStore) ──
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") window.addEventListener("popstate", notify);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const getSearch = () => window.location.search;
const getPath = () => window.location.pathname;

export function useFilters(): [Filters, (next: Partial<Filters>) => void] {
  const search = useSyncExternalStore(subscribe, getSearch);
  const fallback = defaultPeriod(useSyncExternalStore(subscribe, getPath));
  const filters = parseFilters(search, fallback);
  const set = (next: Partial<Filters>) => {
    const merged = { ...filters, ...next };
    // The static demo holds one filter at a time: the newest choice replaces the others.
    if (SNAPSHOT) {
      const chosen = FILTER_KEYS.find((k) => next[k]);
      if (chosen)
        for (const k of FILTER_KEYS) if (k !== chosen) delete merged[k];
    }
    for (const k of FILTER_KEYS) if (!merged[k]) delete merged[k];
    window.history.replaceState(
      null,
      "",
      window.location.pathname + serializeFilters(merged, fallback),
    );
    notify();
  };
  return [filters, set];
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, getPath);
}

/** Go to another page, keeping the filters (search params) unless told otherwise. */
export function navigate(
  path: string,
  search: string = window.location.search,
) {
  window.history.pushState(null, "", path + search);
  window.scrollTo({ top: 0 });
  notify();
}

/** One chart's filter: what applies to it, and how to give it its own or hand it back. */
export function useChartFilter(chart: string) {
  const [page, set] = useFilters();
  const own = page.charts?.[chart];
  const write = (next: Selection | null) => {
    const charts = { ...page.charts };
    if (next) charts[chart] = next;
    else delete charts[chart];
    set({ charts });
  };
  return {
    f: chartFilters(page, chart),
    isOwn: own !== undefined,
    /** Change this chart only; it starts from what it shows now. */
    change: (next: Partial<Selection>) => {
      const base = chartFilters(page, chart);
      const start: Selection = { period: base.period };
      if (base.basis) start.basis = base.basis;
      for (const k of FILTER_KEYS) if (base[k]) start[k] = base[k];
      const merged: Selection = { ...start, ...next };
      for (const k of FILTER_KEYS) if (!merged[k]) delete merged[k];
      write(merged);
    },
    clear: () => write(null),
  };
}

/** One card's rows under one chart's filter (the page's until the chart has its own). */
export function useChartCard(
  slug: CardSlug,
  chart: string,
  extra: CardParams = {},
) {
  const [f] = useFilters();
  const own = chartFilters(f, chart);
  return { query: useCard(slug, cardParams(slug, own, extra)), f: own };
}

/** Active filters (including a non-default period) that none of a chart's cards accept. */
export function ignoredFilters(
  slugs: CardSlug[],
  f: Filters,
  fallback: string = DEFAULT_PERIOD,
): string[] {
  const accepts = new Set<string>(slugs.flatMap((s) => [...cards[s].params]));
  const out: string[] = [];
  if (
    f.period !== fallback &&
    !accepts.has("date_from") &&
    !accepts.has("date_to") &&
    !accepts.has("quarter_start")
  )
    out.push("period");
  const labels: Record<FilterKey, string> = {
    segment: "segment",
    lead_source: "lead source",
    owner_id: "rep",
    corridor: "corridor",
  };
  for (const k of FILTER_KEYS) if (f[k] && !accepts.has(k)) out.push(labels[k]);
  return out;
}

/** Cross-filtering: clicking a thing filters the page to it; clicking it again clears it. */
export function useCrossFilter(): (key: FilterKey, value: unknown) => void {
  const [f, set] = useFilters();
  return (key, value) => {
    const v = String(value);
    set({ [key]: f[key] === v ? undefined : v });
  };
}

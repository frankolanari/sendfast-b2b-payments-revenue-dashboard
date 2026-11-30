/**
 * The page filter lives in the URL (shareable links, PLAN.md Stage 7) and drives every card. A
 * card opened in the focus window can take its own filter to explore with; that filter is held in
 * memory and ends when the window closes (owner, 2026-11-30). Each card receives only the
 * parameters it accepts (the registry).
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
  ["/forecast", "/team"].includes(path) ? CURRENT_QUARTER : DEFAULT_PERIOD;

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
  /** The focused card's own filter, by chart id. Never in the URL. */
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

// ── The focus window: one card opened to explore (nothing here outlives it) ──
let focus: { open: boolean; chart?: string; own?: Selection } = { open: false };
const listeners = new Set<() => void>();
// The Overview was renamed Forecast (owner, 2026-11-30): old links keep working.
if (
  typeof window !== "undefined" &&
  window.location.pathname.startsWith("/overview")
)
  window.history.replaceState(null, "", "/forecast" + window.location.search);
const notify = () => listeners.forEach((l) => l());

export function openFocus(chart?: string) {
  focus = { open: true, chart };
  notify();
}

export function closeFocus() {
  if (!focus.open) return;
  focus = { open: false };
  notify();
}

/** The open card names itself when its filter appears, so bar clicks know which card they mean. */
export function focusOn(chart: string) {
  if (!focus.open || focus.chart === chart) return;
  focus = { ...focus, chart };
  notify();
}

/** The focused card's filter; null hands it back to the page filter. */
export function setFocusFilter(own: Selection | null) {
  focus = { ...focus, own: own ?? undefined };
  notify();
}

const withState = (page: Filters, state: typeof focus): Filters =>
  state.chart && state.own
    ? { ...page, charts: { [state.chart]: state.own } }
    : page;

/** The page's filters plus the focused card's own, if it has one. */
export const withFocus = (page: Filters): Filters => withState(page, focus);

/** What a card shows now, changed: its own filter, complete in itself. */
function changed(base: Filters, next: Partial<Selection>): Selection {
  const start: Selection = { period: base.period };
  if (base.basis) start.basis = base.basis;
  for (const k of FILTER_KEYS) if (base[k]) start[k] = base[k];
  const merged: Selection = { ...start, ...next };
  for (const k of FILTER_KEYS) if (!merged[k]) delete merged[k];
  return merged;
}

/**
 * A click on a bar inside the focus window filters that card only. False when no window is open,
 * so the click belongs to the page.
 */
export function focusCross(
  page: Filters,
  key: FilterKey,
  value: unknown,
): boolean {
  if (!focus.open) return false;
  if (focus.chart) {
    const base = chartFilters(withFocus(page), focus.chart);
    const v = String(value);
    setFocusFilter(changed(base, { [key]: base[key] === v ? undefined : v }));
  }
  return true;
}

// A click that filtered something must not also open the card it was in.
let justFiltered = false;
export const clickFiltered = () => justFiltered;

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
if (typeof window !== "undefined") window.addEventListener("popstate", notify);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const getSearch = () => window.location.search;
const getFocus = () => focus;
const getPath = () => window.location.pathname;

export function useFilters(): [Filters, (next: Partial<Filters>) => void] {
  const search = useSyncExternalStore(subscribe, getSearch);
  const fallback = defaultPeriod(useSyncExternalStore(subscribe, getPath));
  const open = useSyncExternalStore(subscribe, getFocus, getFocus);
  const filters = withState(parseFilters(search, fallback), open);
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
  closeFocus();
  window.history.pushState(null, "", path + search);
  window.scrollTo({ top: 0 });
  notify();
}

/** One card's filter inside the focus window: what applies, and how to change or reset it. */
export function useChartFilter(chart: string) {
  const [page] = useFilters();
  return {
    f: chartFilters(page, chart),
    isOwn: page.charts?.[chart] !== undefined,
    /** Change this card only; it starts from what it shows now. */
    change: (next: Partial<Selection>) =>
      setFocusFilter(changed(chartFilters(page, chart), next)),
    clear: () => setFocusFilter(null),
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
    justFiltered = true;
    setTimeout(() => (justFiltered = false), 0);
    if (focusCross(f, key, value)) return;
    const v = String(value);
    set({ [key]: f[key] === v ? undefined : v });
  };
}

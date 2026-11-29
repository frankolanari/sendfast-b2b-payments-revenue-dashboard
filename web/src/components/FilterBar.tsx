import { SNAPSHOT } from "@/api/client";
import {
  BasisSwitch,
  DimensionSelects,
  FILTER_LABELS,
  useFilterOptions,
} from "@/components/FilterFields";
import { PeriodPicker } from "@/components/PeriodPicker";
import {
  defaultPeriod,
  useFilters,
  usePath,
  type FilterKey,
} from "@/state/filters";

/**
 * The page filter (glass): it drives every chart on the page that has no filter of its own.
 * Which dimension filters show depends on the page.
 */
export function FilterBar({
  show,
  basis = false,
}: {
  show: FilterKey[];
  /** Offer the basis switch for win rate, cycle and deal size. */
  basis?: boolean;
}) {
  const [f, set] = useFilters();
  const fallback = defaultPeriod(usePath());
  const options = useFilterOptions();
  const active =
    show.some((k) => f[k]) || f.period !== fallback || f.basis !== undefined;
  return (
    <div
      role="search"
      aria-label="Filters"
      // Stays in view on wide screens only: on a phone it would cover most of the page.
      className="glass-bar z-10 flex flex-col gap-2 rounded-xl px-3 py-2 lg:sticky lg:top-[4.75rem]"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <PeriodPicker value={f.period} onChange={(period) => set({ period })} />
        <DimensionSelects
          named
          show={show}
          values={f}
          onChange={(k, v) => set({ [k]: v })}
        />
        {show
          .filter((k) => f[k])
          .map((k) => {
            const shown =
              options[k].find((o) => o.value === f[k])?.label ?? f[k];
            return (
              <button
                key={`chip-${k}`}
                type="button"
                onClick={() => set({ [k]: undefined })}
                aria-label={`Remove filter ${FILTER_LABELS[k]}: ${shown}`}
                className="flex items-center gap-1 rounded-full border border-brand-accent/70 px-2.5 py-0.5 text-xs text-foreground hover:bg-foreground/10"
              >
                {FILTER_LABELS[k]}: {shown}
                <span aria-hidden>✕</span>
              </button>
            );
          })}
        {SNAPSHOT && show.length > 0 && (
          <span className="text-xs text-muted-foreground">
            Static demo: one filter at a time
          </span>
        )}
        {active && (
          <button
            type="button"
            onClick={() =>
              set({
                period: fallback,
                basis: undefined,
                segment: undefined,
                lead_source: undefined,
                owner_id: undefined,
                corridor: undefined,
              })
            }
            className="ml-auto text-sm text-ink-secondary underline-offset-4 hover:text-foreground hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>
      {basis && (
        <BasisSwitch value={f.basis} onChange={(b) => set({ basis: b })} />
      )}
    </div>
  );
}

import { SlidersHorizontal } from "lucide-react";
import { Popover } from "radix-ui";
import { SNAPSHOT } from "@/api/client";
import {
  DimensionSelects,
  FILTER_LABELS,
  useFilterOptions,
} from "@/components/FilterFields";
import { PeriodPicker, QuickPeriod } from "@/components/PeriodPicker";
import { fromParam, summary } from "@/lib/multiSelect";
import {
  defaultPeriod,
  useFilters,
  usePath,
  type FilterKey,
} from "@/state/filters";

/**
 * The page filter (glass): one period list, with the other choices behind "Filters" (owner,
 * 2026-11-30: simple for a demo). What is chosen there shows as a chip that removes it. Which
 * dimension filters are offered depends on the page.
 */
export function FilterBar({ show }: { show: FilterKey[] }) {
  const [f, set] = useFilters();
  const fallback = defaultPeriod(usePath());
  const options = useFilterOptions();
  const chosen = show.filter((k) => f[k]);
  const active =
    chosen.length > 0 || f.period !== fallback || f.basis !== undefined;
  return (
    <div
      role="search"
      aria-label="Filters"
      // Stays in view on wide screens only: on a phone it would cover most of the page.
      className="glass-bar z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-3 py-2 lg:sticky lg:top-[4.75rem]"
    >
      <QuickPeriod value={f.period} onChange={(period) => set({ period })} />
      <Popover.Root>
        <Popover.Trigger className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm text-ink-secondary hover:bg-foreground/10 hover:text-foreground">
          <SlidersHorizontal className="size-3.5" aria-hidden />
          Filters
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            aria-label="More filters"
            className="shadow-card z-50 flex max-w-[min(36rem,calc(100vw-1.5rem))] flex-col items-start gap-3 rounded-xl border bg-card p-4"
          >
            <PeriodPicker
              value={f.period}
              onChange={(period) => set({ period })}
            />
            <DimensionSelects
              show={show}
              values={f}
              onChange={(k, v) => set({ [k]: v })}
            />
            {SNAPSHOT && show.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Static demo: one filter at a time
              </p>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {chosen.map((k) => {
        // One chip per filter, naming what is chosen ("Partner, Paid", "Ada + 2 more").
        const shown = summary(
          fromParam(f[k]),
          (v) => options[k].find((o) => o.value === v)?.label ?? v,
        );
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
          Reset
        </button>
      )}
    </div>
  );
}

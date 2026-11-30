import { SlidersHorizontal } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect } from "react";
import { BasisSwitch, DimensionSelects } from "@/components/FilterFields";
import { PeriodPicker } from "@/components/PeriodPicker";
import { cards, type CardSlug } from "@/api/cards.generated";
import {
  FILTER_KEYS,
  focusOn,
  periodOf,
  useChartFilter,
  type FilterKey,
} from "@/state/filters";

/**
 * A card's filter, inside its focus window. What is set here applies to that card while the
 * window is open; "Reset" goes back to the page filter (owner, 2026-11-30).
 */
export function ChartFilter({
  chart,
  name,
  show,
  period = true,
  basis = false,
}: {
  chart: string;
  /** The chart's name, for the controls' accessible labels. */
  name: string;
  show: FilterKey[];
  /** Off for figures that are "as of today". */
  period?: boolean;
  basis?: boolean;
}) {
  const { f, isOwn, change, clear } = useChartFilter(chart);
  useEffect(() => focusOn(chart), [chart]);
  return (
    <div className="flex items-center gap-1">
      <Popover.Root>
        <Popover.Trigger
          aria-label={`Filter ${name}`}
          className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs hover:bg-foreground/10 hover:text-foreground ${
            isOwn
              ? "border border-brand-accent/70 text-foreground"
              : "text-ink-secondary"
          }`}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
          {isOwn ? (period ? periodOf(f).label : "Own filter") : "Filter"}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={12}
            aria-label={`${name}: its own filter`}
            className="shadow-card z-50 flex max-w-[min(36rem,calc(100vw-1.5rem))] flex-col items-start gap-3 rounded-xl border bg-card p-4"
          >
            <p className="text-xs text-muted-foreground">
              These filters end when you close this window.
            </p>
            {period && (
              <PeriodPicker
                value={f.period}
                onChange={(p) => change({ period: p })}
              />
            )}
            <DimensionSelects
              show={show}
              values={f}
              onChange={(k, v) => change({ [k]: v })}
            />
            {basis && (
              <BasisSwitch
                value={f.basis}
                onChange={(b) => change({ basis: b })}
              />
            )}
            {isOwn && (
              <Popover.Close
                onClick={clear}
                className="rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground"
              >
                Reset
              </Popover.Close>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

/**
 * A chart's own filter, offering exactly what its cards accept: no period for "as of today"
 * figures, and only the dimensions the queries filter by.
 */
export function CardFilter({
  slugs,
  chart,
  name,
  basis = false,
}: {
  slugs: CardSlug[];
  chart: string;
  name: string;
  basis?: boolean;
}) {
  const accepts = new Set<string>(slugs.flatMap((s) => [...cards[s].params]));
  return (
    <ChartFilter
      chart={chart}
      name={name}
      show={FILTER_KEYS.filter((k) => accepts.has(k))}
      period={["date_from", "date_to", "quarter_start"].some((p) =>
        accepts.has(p),
      )}
      basis={basis}
    />
  );
}

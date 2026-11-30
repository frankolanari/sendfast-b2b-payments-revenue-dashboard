import { SlidersHorizontal, X } from "lucide-react";
import { Popover } from "radix-ui";
import { BasisSwitch, DimensionSelects } from "@/components/FilterFields";
import { PeriodPicker } from "@/components/PeriodPicker";
import { cards, type CardSlug } from "@/api/cards.generated";
import {
  FILTER_KEYS,
  periodOf,
  useChartFilter,
  type FilterKey,
} from "@/state/filters";

/**
 * One chart's own filter (owner, 2026-11-27). Setting anything here detaches the chart from the
 * page filter; "Use page filter" hands it back at once (its results are still cached).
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
            className="shadow-card z-30 flex max-w-[min(36rem,calc(100vw-1.5rem))] flex-col items-start gap-3 rounded-xl border bg-card p-4"
          >
            <p className="text-xs text-muted-foreground">
              {isOwn
                ? "This chart ignores the page filter."
                : "Change anything here to filter this chart on its own."}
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
                Use page filter
              </Popover.Close>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {isOwn && (
        <button
          type="button"
          onClick={clear}
          aria-label={`Use page filter for ${name}`}
          title="Use page filter"
          className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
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

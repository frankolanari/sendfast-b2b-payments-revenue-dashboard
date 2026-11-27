import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SNAPSHOT } from "@/api/client";
import type { Row } from "@/api/useCard";
import { Gauge } from "@/components/ui/charts/gauge";

const NOTCHES = 30;

export interface Goal {
  /** The figure shown above the bar, in USD, and what it is. */
  value: number;
  label: string;
  /** 0 to 100: how much of the bar is filled. Null when there is no goal to measure against. */
  filled: number | null;
  /** The figure against its goal, in a fixed form: "13% of the $2.8M target". */
  summary: string;
  /** The period and any other fixed facts, one per line. */
  details: string[];
}

/**
 * A figure against its goal (owner, 2026-11-27; shadcn.io's linear gauge): name and what it
 * measures, the figure over a notched bar, and the goal in a footer. Only labelled figures and
 * fixed forms: nothing that would need rewriting for other data.
 */
export function GoalCard({
  name,
  measures,
  query,
  goal,
  filter,
}: {
  name: string;
  measures: string;
  query: Pick<
    UseQueryResult<Row[]>,
    "isPending" | "isError" | "data" | "error"
  >;
  goal: (row: Row) => Goal;
  filter?: ReactNode;
}) {
  const shown = query.data ? goal(query.data[0] ?? {}) : null;
  return (
    <section className="shadow-card flex flex-col overflow-hidden rounded-xl border bg-card">
      <header className="flex items-start justify-between gap-2 p-5 pb-0">
        <div>
          <h2 className="font-display text-lg tracking-tight">{name}</h2>
          <p className="text-sm text-muted-foreground">{measures}</p>
        </div>
        {filter}
      </header>
      <div className="flex flex-1 flex-col justify-end px-5 py-6">
        {query.isPending ? (
          <div
            className="h-20 animate-pulse rounded-lg bg-muted/60"
            aria-busy="true"
            aria-label="Loading"
          />
        ) : !shown ? (
          <p className="text-sm text-destructive">
            {SNAPSHOT && query.error instanceof Error
              ? query.error.message
              : "This figure couldn't load. Try again later."}
          </p>
        ) : (
          <Gauge
            orientation="linear"
            // With no goal the bar stays empty; the footer says why.
            value={shown.filled ?? 0}
            centerValue={shown.value}
            defaultLabel={shown.label}
            formatOptions={{
              style: "currency",
              currency: "USD",
              notation: "compact",
              maximumFractionDigits: 1,
            }}
            totalNotches={NOTCHES}
            notchWidthPercent={62}
            activeFill="var(--chart-1)"
            ariaLabel={`${name}: ${shown.summary}`}
          />
        )}
      </div>
      {/* One footer height for all, so the bars line up across a row. */}
      {shown && (
        <footer className="min-h-20 border-t bg-foreground/5 px-5 py-3">
          <p className="text-sm font-medium">{shown.summary}</p>
          {shown.details.map((line) => (
            <p key={line} className="text-xs text-muted-foreground">
              {line}
            </p>
          ))}
        </footer>
      )}
    </section>
  );
}

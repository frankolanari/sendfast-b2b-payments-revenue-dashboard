import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SNAPSHOT } from "@/api/client";
import type { Row } from "@/api/useCard";
import { NotchedBar } from "@/charts/NotchedBar";
import { TargetColumns } from "@/charts/TargetColumns";
import { FocusCard } from "@/components/FocusCard";
import { Bone, Skeleton } from "@/components/Skeleton";
import { currency } from "@/lib/format";

export interface Goal {
  /**
   * How the figure is drawn. A bar fills towards a target, so it is only for money already
   * won; a forecast is two columns side by side; a ratio is the figure alone.
   */
  kind: "bar" | "columns" | "figure";
  /** The main figure, already formatted, and what it is. */
  headline: string;
  label: string;
  /** The figure in USD. */
  value: number;
  /** For columns: the parts the figure is made of, bottom first. */
  parts?: { label: string; value: number }[];
  /** What the figure is measured against, marked on the bar; null when there is nothing. */
  target: number | null;
  /** What that mark is called: "Target". */
  targetName: string;
  /** Written where the filled bar stops, such as the share of target reached. */
  endLabel?: string;
  /** The figure against its goal, in a fixed form: "13% of target · $2.5M to go". */
  summary: string;
  /** The period and any other fixed facts, one per line. */
  details: string[];
}

/**
 * A figure against its goal: name and what it measures, the figure with its picture, and the
 * result in a footer. Only labelled figures and fixed forms: nothing that would need rewriting
 * for other data (owner, 2026-11-27).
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
    <FocusCard
      name={name}
      narrow
      className="shadow-card flex flex-col overflow-hidden rounded-xl border bg-card"
    >
      {({ open, control }) => (
        <>
          <header className="flex items-start justify-between gap-2 p-5 pb-0">
            <div>
              <h2 className="font-display text-lg tracking-tight">{name}</h2>
              <p className="text-sm text-muted-foreground">{measures}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {open && filter}
              {control}
            </div>
          </header>
          <div className="flex flex-1 flex-col px-5 py-5">
            {query.isPending ? (
              <Skeleton className="flex flex-col gap-3">
                <Bone className="h-8 w-40" />
                <Bone className="h-2.5 w-full rounded-full" />
                <Bone className="h-3 w-2/3" />
              </Skeleton>
            ) : !shown ? (
              <p className="text-sm text-destructive">
                {SNAPSHOT && query.error instanceof Error
                  ? query.error.message
                  : "This figure couldn't load. Try again later."}
              </p>
            ) : (
              <>
                <p
                  className={
                    shown.kind === "figure"
                      ? "font-display text-5xl tracking-tight"
                      : "text-2xl font-semibold"
                  }
                >
                  {shown.headline}
                </p>
                <p className="mb-2 text-sm text-muted-foreground">
                  {shown.label}
                </p>
                {shown.kind === "bar" && (
                  <NotchedBar
                    value={shown.value}
                    target={shown.target}
                    targetLabel={`${shown.targetName} ${currency(shown.target)}`}
                    endLabel={shown.endLabel}
                    ariaLabel={`${name}: ${shown.label} ${shown.headline}. ${shown.endLabel ? `${shown.endLabel} of target. ` : ""}${shown.summary}`}
                  />
                )}
                {shown.kind === "columns" && (
                  <TargetColumns
                    name={name}
                    target={shown.target}
                    targetName={shown.targetName}
                    parts={shown.parts ?? []}
                  />
                )}
              </>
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
        </>
      )}
    </FocusCard>
  );
}

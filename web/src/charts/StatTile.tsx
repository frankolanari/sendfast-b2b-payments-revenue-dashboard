import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SNAPSHOT } from "@/api/client";
import type { Row } from "@/api/useCard";

/** One headline figure, read in the same order as every chart: name, figure, finding, note. */
export function StatTile({
  name,
  query,
  value,
  finding,
  note,
  filter,
  visual,
}: {
  name: string;
  query: Pick<
    UseQueryResult<Row[]>,
    "isPending" | "isError" | "data" | "error"
  >;
  value: (row: Row) => ReactNode;
  finding: (row: Row) => ReactNode;
  note?: (row: Row) => ReactNode;
  filter?: ReactNode;
  /** A picture of the figure, above it (a gauge). Return null when there is nothing to draw. */
  visual?: (row: Row) => ReactNode;
}) {
  const row = query.data?.[0] ?? {};
  // Centred under a gauge; laid out like any other figure when there is none to draw.
  const picture = query.data ? visual?.(row) : null;
  return (
    <section className="shadow-card flex flex-col rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-lg tracking-tight">{name}</h2>
        {filter}
      </div>
      {query.isPending ? (
        <div
          className="mt-3 h-16 animate-pulse rounded-lg bg-muted/60"
          aria-busy="true"
          aria-label="Loading"
        />
      ) : query.isError ? (
        <p className="mt-3 text-sm text-destructive">
          {SNAPSHOT && query.error instanceof Error
            ? query.error.message
            : "This figure couldn't load. Try again later."}
        </p>
      ) : (
        <>
          {picture}
          {/* No tabular-nums: Cal Sans makes the decimal point full-width under it. */}
          <div
            className={`font-display tracking-tight ${picture ? "-mt-4 text-center text-3xl" : "mt-2 text-4xl"}`}
          >
            {value(row)}
          </div>
          <p
            className={`mt-1 text-sm font-medium text-ink-secondary ${picture ? "text-center" : ""}`}
          >
            {finding(row)}
          </p>
          {note && (
            <p
              className={`mt-0.5 text-xs text-muted-foreground ${picture ? "text-center" : ""}`}
            >
              {note(row)}
            </p>
          )}
        </>
      )}
    </section>
  );
}

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SNAPSHOT } from "@/api/client";
import type { Row } from "@/api/useCard";
import { FocusCard } from "@/components/FocusCard";
import { Bone, Skeleton } from "@/components/Skeleton";

/** One headline figure, read in the same order as every chart: name, figure, finding, note. */
export function StatTile({
  name,
  query,
  value,
  finding,
  note,
  filter,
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
}) {
  const row = query.data?.[0] ?? {};
  return (
    <FocusCard
      name={name}
      narrow
      className="shadow-card flex flex-col rounded-xl border bg-card p-5"
    >
      {({ open, control }) => (
        <>
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-display text-lg tracking-tight">{name}</h2>
            <div className="flex shrink-0 gap-1">
              {open && filter}
              {control}
            </div>
          </div>
          {query.isPending ? (
            <Skeleton className="mt-3 flex flex-col gap-2.5">
              <Bone className="h-9 w-24" />
              <Bone className="h-3 w-40 max-w-full" />
            </Skeleton>
          ) : query.isError ? (
            <p className="mt-3 text-sm text-destructive">
              {SNAPSHOT && query.error instanceof Error
                ? query.error.message
                : "This figure couldn't load. Try again later."}
            </p>
          ) : (
            <>
              {/* No tabular-nums: Cal Sans makes the decimal point full-width under it. */}
              <div className="mt-2 font-display text-4xl tracking-tight">
                {value(row)}
              </div>
              <p className="mt-1 text-sm font-medium text-ink-secondary">
                {finding(row)}
              </p>
              {note && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {note(row)}
                </p>
              )}
            </>
          )}
        </>
      )}
    </FocusCard>
  );
}

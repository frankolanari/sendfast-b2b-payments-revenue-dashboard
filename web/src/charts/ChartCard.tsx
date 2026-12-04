import { Download, Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SNAPSHOT } from "@/api/client";
import type { Figure } from "@/insights/figures";
import { toCsv } from "@/lib/table";
import { FocusCard } from "@/components/FocusCard";
import { Bone, ChartBones, Skeleton, TableBones } from "@/components/Skeleton";
import { DataTable } from "./DataTable";
import type { UseQueryResult } from "@tanstack/react-query";

/** Labelled figures in a fixed form: what a chart says, in place of a written sentence. */
export function Figures({ items }: { items: Figure[] }) {
  if (!items.length) return <span>No figures for this selection</span>;
  return (
    <span className="flex flex-wrap gap-x-5 gap-y-1">
      {items.map((f) => (
        // A short figure stays whole (the row wraps between figures first); a long message, as on
        // small data, wraps instead of pushing its card wider than a phone.
        <span key={f.label} className="min-w-0 max-w-full">
          <span className="font-normal text-muted-foreground">{f.label} </span>
          <span className="text-foreground">{f.value}</span>
        </span>
      ))}
    </span>
  );
}

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const url = URL.createObjectURL(
    new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
  });
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * The card every chart sits in, read top to bottom (owner, 2026-11-25): a short name that is
 * easy to scan, the finding under it, then a small note saying what the chart shows.
 * Loading, empty and error states are handled here once.
 */
export function ChartCard({
  name,
  insight,
  note,
  query,
  isEmpty,
  className,
  ignores,
  actions,
  filter,
  ownDownload = false,
  skeleton = "chart",
  children,
}: {
  /** What the chart is, in a few words: "Sales funnel". */
  name: string;
  /** What it says right now, from the data on screen: labelled figures. */
  insight: ReactNode;
  /** What is measured and how to read it. */
  note?: ReactNode;
  query: Pick<
    UseQueryResult<unknown[]>,
    "isPending" | "isError" | "data" | "error"
  >;
  isEmpty?: boolean;
  /** What the card loads as: bars (the default) or a table (owner, 2026-12-03). */
  skeleton?: "chart" | "table";
  className?: string;
  /** Active filters this chart can't apply (state/filters ignoredFilters). */
  ignores?: string[];
  /** Controls that change how this chart reads (e.g. Group by). */
  actions?: ReactNode;
  /** The chart's own filter (components/ChartFilter). */
  filter?: ReactNode;
  /** The content downloads its own list as shown, so the card offers no second download. */
  ownDownload?: boolean;
  children: ReactNode;
}) {
  const [showData, setShowData] = useState(false);
  const rows = (query.data ?? []) as Record<string, unknown>[];
  const empty =
    isEmpty ?? (query.data !== undefined && query.data.length === 0);
  return (
    <FocusCard
      name={name}
      className={`shadow-card flex flex-col rounded-xl border bg-card p-4 sm:p-5 ${className ?? ""}`}
      onClose={() => setShowData(false)}
    >
      {({ open, control }) => (
        <>
          <header className="mb-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-xl tracking-tight">{name}</h2>
              <div className="flex shrink-0 gap-1">
                {open && filter}
                {open && rows.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-pressed={showData}
                      aria-label={`${showData ? "Show chart" : "Show data"}: ${name}`}
                      onClick={() => setShowData((v) => !v)}
                      className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-ink-secondary hover:bg-foreground/10 hover:text-foreground aria-pressed:bg-foreground/10"
                    >
                      <Table2 className="size-3.5" aria-hidden />
                      {showData ? "Chart" : "Data"}
                    </button>
                    {!ownDownload && (
                      <button
                        type="button"
                        aria-label={`Download ${name} as CSV`}
                        title="Download CSV"
                        onClick={() => downloadCsv(name, rows)}
                        className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
                      >
                        <Download className="size-3.5" aria-hidden />
                      </button>
                    )}
                  </>
                )}
                {control}
              </div>
            </div>
            {query.isPending ? (
              <Bone className="mt-2 h-4 w-72 max-w-full" />
            ) : query.isError ? null : (
              <p className="mt-1 text-sm font-medium text-ink-secondary">
                {insight}
              </p>
            )}
            {note && (
              <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
            )}
            {ignores && ignores.length > 0 && (
              <p className="mt-2 inline-block rounded-md border border-brand-accent/50 px-2 py-0.5 text-xs text-ink-secondary">
                Not affected by {ignores.join(", ")}
              </p>
            )}
            {actions && <div className="mt-3">{actions}</div>}
          </header>
          <div className="relative flex-1">
            {query.isPending ? (
              <Skeleton>
                {skeleton === "table" ? <TableBones /> : <ChartBones />}
              </Skeleton>
            ) : query.isError ? (
              <p className="py-16 text-center text-sm text-destructive">
                {SNAPSHOT && query.error instanceof Error
                  ? query.error.message
                  : "This chart couldn't load. Try again later."}
              </p>
            ) : empty ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No data for these filters.
              </p>
            ) : open && showData ? (
              <DataTable rows={rows} caption={`${name}: data`} />
            ) : (
              children
            )}
          </div>
        </>
      )}
    </FocusCard>
  );
}

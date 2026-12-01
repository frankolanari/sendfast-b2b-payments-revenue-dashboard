import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Row } from "@/api/useCard";
import { inputClass } from "@/components/Field";
import { useFocused } from "@/components/FocusCard";
import {
  columnLabel,
  formatCell,
  searchRows,
  sortRowsBy,
  toCsv,
  visibleColumns,
} from "@/lib/table";
import { toNumber } from "@/lib/format";

export interface Column {
  key: string;
  label?: string;
  render?: (row: Row) => ReactNode;
}

/** The table used for drill-downs and "Show data". Numbers right-aligned; scrolls if tall. */
export function DataTable({
  rows,
  columns,
  caption,
  rowKey,
  explore,
}: {
  rows: Row[];
  columns?: Column[];
  caption: string;
  rowKey?: string;
  /** A list to work through: search these columns, sort by any, and download what shows. */
  explore?: { search: string[]; searchLabel: string; file: string };
}) {
  // Downloading belongs to the expanded view (owner, 2026-11-30: cards carry no such buttons).
  const focused = useFocused();
  const [typed, setTyped] = useState("");
  const [sort, setSort] = useState<{ key?: string; direction: "asc" | "desc" }>(
    { direction: "asc" },
  );
  const cols: Column[] =
    columns ?? visibleColumns(rows).map((key) => ({ key }));
  const numeric = (k: string) =>
    rows.some((r) => r[k] !== null && toNumber(r[k]) !== null) &&
    !/_id$/.test(k);
  const shown = explore
    ? sortRowsBy(
        searchRows(rows, typed, explore.search),
        sort.key,
        sort.direction,
      )
    : rows;
  // A new column opens with names A to Z, and numbers largest first.
  const by = (key: string) =>
    setSort((s) => ({
      key,
      direction:
        s.key === key
          ? s.direction === "asc"
            ? "desc"
            : "asc"
          : numeric(key)
            ? "desc"
            : "asc",
    }));
  const save = () => {
    const named = shown.map((r) =>
      Object.fromEntries(
        cols.map((c) => [c.label ?? columnLabel(c.key), r[c.key]]),
      ),
    );
    const url = URL.createObjectURL(
      new Blob([toCsv(named)], { type: "text/csv;charset=utf-8" }),
    );
    Object.assign(document.createElement("a"), {
      href: url,
      download: `${explore!.file}.csv`,
    }).click();
    URL.revokeObjectURL(url);
  };
  const table = (
    <div
      className="max-h-96 overflow-auto rounded-lg border"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-card">
          <tr className="border-b">
            {cols.map((c) => {
              const on = sort.key === c.key;
              const Arrow = sort.direction === "asc" ? ArrowUp : ArrowDown;
              const label = c.label ?? columnLabel(c.key);
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={
                    explore
                      ? on
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined
                  }
                  className={`px-3 py-2 font-medium text-muted-foreground ${numeric(c.key) ? "text-right" : "text-left"}`}
                >
                  {explore ? (
                    <button
                      type="button"
                      onClick={() => by(c.key)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground ${on ? "text-foreground" : ""}`}
                    >
                      {label}
                      {on && <Arrow className="size-3" aria-hidden />}
                    </button>
                  ) : (
                    label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr
              key={rowKey ? String(r[rowKey]) : i}
              className="border-b border-border/60 hover:bg-foreground/5"
            >
              {cols.map((c) => (
                <td
                  key={c.key}
                  className={`px-3 py-2 ${explore ? "whitespace-nowrap" : ""} ${numeric(c.key) ? "text-right tabular-nums" : ""}`}
                >
                  {c.render ? c.render(r) : formatCell(c.key, r[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (!explore) return table;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={explore.searchLabel}
          placeholder={explore.searchLabel}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={`${inputClass} w-64 max-w-full`}
        />
        {focused && (
          <button
            type="button"
            onClick={save}
            disabled={!shown.length}
            className="ml-auto flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-ink-secondary hover:bg-foreground/10 hover:text-foreground disabled:opacity-50"
          >
            <Download className="size-3.5" aria-hidden />
            Download CSV
          </button>
        )}
      </div>
      {table}
    </div>
  );
}

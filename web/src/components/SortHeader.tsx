import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Row } from "@/api/useCard";
import { sortRowsBy } from "@/lib/table";

export type Direction = "asc" | "desc";
export interface SortState {
  key?: string;
  direction: Direction;
}

/**
 * Sorting for a table built by hand (owner, 2026-12-02: every table sorts by any column). Rows
 * keep their order until a column is chosen; a column sorts by its row value, blanks last.
 * Numbers open largest first, words A to Z; choosing the same column again turns it round.
 */
export function useSort(numeric: (key: string) => boolean) {
  const [sort, setSort] = useState<SortState>({ direction: "asc" });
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
  const sorted = <T extends Row>(rows: T[]) =>
    sortRowsBy(rows, sort.key, sort.direction);
  return { sort, by, sorted };
}

/** A column heading that sorts its table. */
export function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = "right",
  className = "",
}: {
  label: ReactNode;
  sortKey: string;
  sort: SortState;
  onSort: (key: string) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const on = sort.key === sortKey;
  const Arrow = !on
    ? ArrowUpDown
    : sort.direction === "asc"
      ? ArrowUp
      : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={
        on ? (sort.direction === "asc" ? "ascending" : "descending") : "none"
      }
      className={`align-bottom font-medium text-muted-foreground ${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-end gap-1 hover:text-foreground ${align === "right" ? "flex-row-reverse text-right" : "text-left"} ${on ? "text-foreground" : ""}`}
      >
        <span>{label}</span>
        <Arrow
          className={`mb-0.5 size-3 shrink-0 ${on ? "" : "opacity-40"}`}
          aria-hidden
        />
      </button>
    </th>
  );
}

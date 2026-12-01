/** Generic display of card columns: headers and cells formatted from the column's name. */
import { cap } from "@/insights/common";
import { count, currency, day, percent, toNumber } from "./format";

export function columnLabel(key: string): string {
  const s = key
    .replace(/_usd/g, "")
    .replace(/^__.*/, "")
    .replace(/_/g, " ")
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const CODE_COLUMNS = new Set([
  "segment",
  "lead_source",
  "stage",
  "outcome",
  "health_status",
  "event_type",
  "activation_speed",
  "component",
  "step",
  "category",
  "dimension",
]);

export function formatCell(key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}($|T)/.test(v))
    return day(v.slice(0, 10));
  if (/(_id|^id$|_rank|_order)$/.test(key)) return String(v);
  if (CODE_COLUMNS.has(key))
    return cap(String(v).replace(/_/g, key === "segment" ? "_" : " "));
  const n = toNumber(v);
  if (n === null) return String(v);
  if (/(rate|share|retention|^nrr$|trend)/.test(key)) return percent(n);
  if (/_usd/.test(key)) return currency(n, { compact: false });
  return Number.isInteger(n)
    ? count(n)
    : n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/** Columns worth showing: internal keys and ids are left out. */
export const visibleColumns = (rows: Record<string, unknown>[]) =>
  rows.length
    ? Object.keys(rows[0]).filter(
        (k) => !/^__|_id$|_rank$|_order$|^color$/.test(k),
      )
    : [];

export function toCsv(rows: Record<string, unknown>[]): string {
  const cols = rows.length
    ? Object.keys(rows[0]).filter((k) => !k.startsWith("__") && k !== "color")
    : [];
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`; // no spreadsheet formulas
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    cols.join(","),
    ...rows.map((r) => cols.map((c) => cell(r[c])).join(",")),
  ].join("\n");
}

type Cells = Record<string, unknown>;

/** Rows whose text in any of these columns contains what was typed. */
export function searchRows<T extends Cells>(
  rows: T[],
  query: string,
  keys: string[],
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    keys.some((k) =>
      String(r[k] ?? "")
        .toLowerCase()
        .includes(q),
    ),
  );
}

/** Sorted by one column, numbers as numbers; blanks last either way. */
export function sortRowsBy<T extends Cells>(
  rows: T[],
  key: string | undefined,
  direction: "asc" | "desc",
): T[] {
  if (!key) return rows;
  const way = direction === "asc" ? 1 : -1;
  const blank = (v: unknown) => v === null || v === undefined || v === "";
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (blank(x) || blank(y))
      return blank(x) === blank(y) ? 0 : blank(x) ? 1 : -1;
    const order =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y));
    return order * way;
  });
}

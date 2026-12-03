import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { docsData } from "./docs.generated";
import { LAYERS } from "./graph";
import { ColumnTable, layerLabel, Prose } from "./TablePanel";
import type { DocNode, Layer } from "./types";

function matchesQuery(n: DocNode, q: string): boolean {
  if (!q) return true;
  return (
    n.id.includes(q) ||
    n.description.toLowerCase().includes(q) ||
    n.columns.some(
      (c) => c.name.includes(q) || c.description.toLowerCase().includes(q),
    )
  );
}

/** Every table and column, searchable. Staging text comes from the schema contract. */
export function Dictionary({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [layer, setLayer] = useState<Layer | "all">("all");
  const [query, setQuery] = useState("");
  // What the reader opened or closed by hand wins over the default (the selected table, or a
  // short search result). A table selected from elsewhere starts open.
  const [byHand, setByHand] = useState<ReadonlyMap<string, boolean>>(new Map());
  useEffect(() => {
    if (!selected) return;
    setByHand((m) => {
      if (!m.has(selected)) return m;
      const next = new Map(m);
      next.delete(selected);
      return next;
    });
  }, [selected]);
  const q = query.trim().toLowerCase();
  const shown = docsData.nodes.filter(
    (n) => (layer === "all" || n.layer === layer) && matchesQuery(n, q),
  );
  const isOpen = (id: string) =>
    byHand.get(id) ?? (id === selected || (q !== "" && shown.length <= 6));
  const allCols = docsData.nodes.flatMap((n) => n.columns);
  const undescribed = allCols.filter((c) => !c.description).length;
  const layers: [Layer | "all", string][] = [
    ["all", "All"],
    ...LAYERS.map((l): [Layer, string] => [l.id, l.label]),
  ];

  return (
    <div>
      <div className="rounded-xl border bg-card p-5">
        <h2 className="font-display text-xl tracking-tight">
          Conventions{" "}
          <span className="ml-2 font-sans text-sm tracking-normal text-muted-foreground">
            schema contract v{docsData.contractVersion}
          </span>
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
          {docsData.conventions.map((c) => (
            <li key={c}>
              <Prose text={c} />
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 rounded-md border px-3 py-2 text-xs text-ink-secondary">
        {undescribed === 0
          ? `All ${allCols.length} columns are described: staging from the schema contract, intermediate models and marts from the dbt files. A check fails the build if a new column is added without a description.`
          : `${undescribed} of ${allCols.length} columns have no description yet.`}
      </p>

      <div className="mb-3 mt-5 flex flex-wrap items-center gap-3 text-sm">
        <div
          className="flex rounded-lg bg-foreground/5 p-0.5"
          role="group"
          aria-label="Layer"
        >
          {layers.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={layer === id}
              onClick={() => setLayer(id)}
              className={
                layer === id
                  ? "rounded-md bg-card px-2.5 py-1 font-medium shadow-sm"
                  : "rounded-md px-2.5 py-1 text-ink-secondary hover:text-foreground"
              }
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1">
          <Search className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search tables and columns</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tables and columns"
            className="w-56 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <span className="text-xs text-muted-foreground">
          {shown.length} tables
        </span>
      </div>

      <div className="space-y-2">
        {shown.map((n) => (
          <details
            key={n.id}
            id={`dict-${n.id}`}
            open={isOpen(n.id)}
            className="group rounded-xl border bg-card"
          >
            <summary
              className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-3"
              onClick={(e) => {
                // we own the open state; the browser's own toggle would fight it
                e.preventDefault();
                const next = !isOpen(n.id);
                setByHand((m) => new Map(m).set(n.id, next));
                onSelect(next ? n.id : n.id === selected ? null : selected);
              }}
            >
              <span className="font-mono text-sm font-medium">{n.id}</span>
              <span className="text-xs text-muted-foreground">
                {layerLabel(n)} · {n.group} · {n.columns.length} columns
              </span>
              <span className="w-full text-xs text-ink-secondary">
                {n.description ? (
                  <Prose text={n.description} />
                ) : (
                  "No description yet."
                )}
              </span>
            </summary>
            <div className="border-t px-4 pb-4 pt-2">
              {n.grain && (
                <p className="mb-2 text-xs">
                  <span className="text-muted-foreground">Grain </span>
                  {n.grain}
                </p>
              )}
              <ColumnTable node={n} />
            </div>
          </details>
        ))}
        {shown.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nothing matches.
          </p>
        )}
      </div>
    </div>
  );
}

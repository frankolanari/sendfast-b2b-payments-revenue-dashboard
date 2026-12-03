import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { docsData } from "./docs.generated";
import { Prose } from "./TablePanel";

/**
 * The semantic layer: one written definition per metric (metrics/metrics.yml), the mart column
 * it is computed from, and what it leaves out. No figures here: the dashboard shows those.
 */
export function MetricsDoc({
  focus,
  onOpenTable,
}: {
  focus: string | null;
  onOpenTable: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState("all");
  const q = query.trim().toLowerCase();
  const shown = docsData.metrics.filter(
    (m) =>
      (page === "all" || m.page === page) &&
      (!q || `${m.name} ${m.label} ${m.definition}`.toLowerCase().includes(q)),
  );
  const sliceable = docsData.nodes.filter((n) => n.semanticDimensions?.length);

  useEffect(() => {
    if (focus)
      document
        .getElementById(`metric-${focus}`)
        ?.scrollIntoView({ block: "center" });
  }, [focus]);

  return (
    <div>
      <div className="rounded-xl border bg-card p-5 text-sm text-ink-secondary">
        <h2 className="font-display text-xl tracking-tight text-foreground">
          How a figure is made
        </h2>
        <p className="mt-2">
          Each metric has one written definition. It names the mart and column
          it is computed from, so the logic lives in the mart, never in the
          dashboard. A check compares these definitions with the independent
          answer key and with the dbt semantic layer, so the words and the
          numbers can&apos;t drift apart.
        </p>
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1">
          <Search className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search metrics</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search metrics"
            className="w-48 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div
          className="flex flex-wrap rounded-lg bg-foreground/5 p-0.5"
          role="group"
          aria-label="Dashboard page"
        >
          {["all", ...docsData.metricPages].map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={page === o}
              onClick={() => setPage(o)}
              className={
                page === o
                  ? "rounded-md bg-card px-2.5 py-1 font-medium shadow-sm"
                  : "rounded-md px-2.5 py-1 text-ink-secondary hover:text-foreground"
              }
            >
              {o === "all" ? "All pages" : o}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {shown.length} metrics
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((m) => (
          <article
            key={m.name}
            id={`metric-${m.name}`}
            className={`shadow-card rounded-xl border bg-card p-5 ${focus === m.name ? "ring-2 ring-brand-accent" : ""}`}
          >
            <h3 className="font-display text-lg tracking-tight">{m.label}</h3>
            <p className="font-mono text-xs text-muted-foreground">{m.name}</p>
            <p className="mt-2 text-sm text-ink-secondary">
              <Prose text={m.definition} />
            </p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Computed in</dt>
              <dd>
                <button
                  type="button"
                  onClick={() => onOpenTable(m.mart)}
                  className="font-mono hover:underline"
                >
                  {m.mart}.{m.column}
                </button>
              </dd>
              <dt className="text-muted-foreground">Grain</dt>
              <dd>{m.grain}</dd>
              <dt className="text-muted-foreground">Unit</dt>
              <dd>{m.unit}</dd>
              <dt className="text-muted-foreground">Shown on</dt>
              <dd>{m.page}</dd>
              <dt className="text-muted-foreground">Owner</dt>
              <dd>{m.owner}</dd>
            </dl>
            <h4 className="mb-1 mt-3 text-xs font-medium text-muted-foreground">
              Formula
            </h4>
            {m.formula ? (
              <div className="rounded-lg bg-foreground/5 p-3 font-mono text-xs">
                <p className="break-words">
                  <span className="text-muted-foreground">{m.name} = </span>
                  {m.formula.expression}
                </p>
                {m.formula.parts.length > 0 && (
                  <ul className="mt-2 space-y-1 border-t pt-2">
                    {m.formula.parts.map((p) => (
                      <li key={p.name} className="break-words">
                        <span className="text-muted-foreground">
                          {p.name} ={" "}
                        </span>
                        {p.expression}
                        {p.source && (
                          <span className="text-muted-foreground">
                            {" "}
                            on {p.source}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Not in the semantic layer:{" "}
                {m.semanticGap ?? "no reason written."}
              </p>
            )}
            {m.edgeCases.length > 0 && (
              <>
                <h4 className="mb-1 mt-3 text-xs font-medium text-muted-foreground">
                  Edge cases
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                  {m.edgeCases.map((e) => (
                    <li key={e}>
                      <Prose text={e} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </article>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-display text-2xl tracking-tight">
        Slice by
      </h2>
      <p className="mb-3 text-sm text-ink-secondary">
        The dbt semantic models say which dimensions each mart can be cut by.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {sliceable.map((n) => (
          <div key={n.id} className="rounded-xl border bg-card p-4">
            <button
              type="button"
              onClick={() => onOpenTable(n.id)}
              className="font-mono text-sm hover:underline"
            >
              {n.id}
            </button>
            <p className="mt-2 flex flex-wrap gap-1">
              {n.semanticDimensions!.map((d) => (
                <span
                  key={d.name}
                  className="rounded border px-1.5 py-0.5 text-xs text-ink-secondary"
                >
                  {d.name}
                  <span className="text-muted-foreground"> · {d.type}</span>
                </span>
              ))}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

import { useState } from "react";
import { Dictionary } from "@/docs/Dictionary";
import { docsData } from "@/docs/docs.generated";
import { ModelView } from "@/docs/ModelView";
import { MetricsDoc } from "@/docs/MetricsDoc";
import { byId } from "@/docs/TablePanel";

type Tab = "model" | "dictionary" | "metrics";

const TABS: { id: Tab; label: string }[] = [
  { id: "model", label: "Data model" },
  { id: "dictionary", label: "Data dictionary" },
  { id: "metrics", label: "Metrics" },
];

function fromHash(): { tab: Tab; table: string | null } {
  const [tab, id] = window.location.hash.slice(1).split("/");
  return {
    tab: TABS.some((t) => t.id === tab) ? (tab as Tab) : "model",
    table: id && byId.has(id) ? id : null,
  };
}

/** Documentation: how the data is shaped, what each field means and how each figure is defined. */
export function DocsPage() {
  const [start] = useState(fromHash);
  const [tab, setTabState] = useState<Tab>(start.tab);
  const [selected, setSelected] = useState<string | null>(start.table);
  const [metric, setMetric] = useState<string | null>(null);

  // The tab and table live in the URL hash, so a link opens the same view.
  const remember = (t: Tab, id: string | null) =>
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#${t}${id ? `/${id}` : ""}`,
    );
  const setTab = (t: Tab) => {
    setTabState(t);
    remember(t, selected);
  };
  const select = (id: string | null) => {
    setSelected(id);
    remember(tab, id);
  };
  const openTable = (id: string) => {
    setSelected(id);
    setTabState("model");
    remember("model", id);
    window.scrollTo({ top: 0 });
  };
  const openMetric = (name: string) => {
    setMetric(name);
    setTabState("metrics");
    remember("metrics", null);
  };

  const count = (layer: string) =>
    docsData.nodes.filter((n) => n.layer === layer).length;
  const facts: [string, string][] = [
    [`${count("staging")} staging`, "tables"],
    [`${count("intermediate")} intermediate`, "models"],
    [`${count("mart")} marts`, ""],
    [`${docsData.metrics.length}`, "metrics"],
  ];

  return (
    <div>
      <p className="max-w-3xl text-ink-secondary">
        What is behind the dashboard: the tables and how they connect, what
        every field means, and how each metric is defined. Everything here is
        generated from the schema contract, the dbt project and the metric
        dictionary, so it can&apos;t disagree with them.
      </p>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {facts.map(([a, b]) => (
          <span key={a}>
            <span className="text-foreground">{a}</span>{" "}
            <span className="text-muted-foreground">{b}</span>
          </span>
        ))}
      </p>

      <div
        className="mt-6 inline-flex rounded-lg bg-foreground/5 p-0.5 text-sm"
        role="tablist"
        aria-label="Documentation"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? "rounded-md bg-card px-3 py-1.5 font-medium shadow-sm"
                : "rounded-md px-3 py-1.5 text-ink-secondary hover:text-foreground"
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel">
        {tab === "model" && (
          <ModelView
            selected={selected}
            onSelect={select}
            onOpenMetric={openMetric}
          />
        )}
        {tab === "dictionary" && (
          <Dictionary selected={selected} onSelect={select} />
        )}
        {tab === "metrics" && (
          <MetricsDoc focus={metric} onOpenTable={openTable} />
        )}
      </div>
    </div>
  );
}

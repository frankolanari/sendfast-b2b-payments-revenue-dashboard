import { useState } from "react";
import { useCard, type Row } from "@/api/useCard";
import { rateWorking } from "@/insights/overview";
import { partLabel } from "./CompositionBar";
import { DataTable, type Column } from "./DataTable";
import { dealColumns } from "./dealColumns";
import { ListDialog } from "./ListDialog";

const RESULTS = [
  { key: "all", label: "All" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
] as const;

/** The closed deals a stage's chance of winning is counted from, each marked won or lost. */
export function RateDeals({
  row,
  onClose,
}: {
  /** The stage's row on the composition card. */
  row: Row;
  onClose: () => void;
}) {
  const q = useCard("stage_rate_deals", {});
  const [result, setResult] = useState<(typeof RESULTS)[number]["key"]>("all");
  const stage = String(row.part);
  const rows = (q.data ?? []).filter(
    (r) => r.stage === stage && (result === "all" || r.outcome === result),
  );
  const title = `${partLabel(stage)}: chance of winning`;
  const columns: Column[] = [
    ...dealColumns,
    {
      key: "outcome",
      label: "Result",
      render: (r) => (r.outcome === "won" ? "Won" : "Lost"),
    },
    { key: "close_date", label: "Closed on" },
  ];
  return (
    <ListDialog
      title={title}
      working={rateWorking(row)}
      note={`Every deal that had reached ${partLabel(stage)} and closed in the 12 months to Oct 31, 2026, across the whole company.`}
      query={q}
      onClose={onClose}
    >
      <div
        role="group"
        aria-label="Result"
        className="inline-flex self-start rounded-lg bg-foreground/5 p-0.5 text-sm"
      >
        {RESULTS.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={result === r.key}
            onClick={() => setResult(r.key)}
            className={`rounded-md px-3 py-1 ${result === r.key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <DataTable
        key={result}
        caption={`${title}: deals`}
        rowKey="opportunity_id"
        rows={rows}
        columns={columns}
        explore={{
          search: ["account_name", "owner_name"],
          searchLabel: "Search company or owner",
          file: `${stage}_${result}_closed_deals`,
        }}
      />
    </ListDialog>
  );
}

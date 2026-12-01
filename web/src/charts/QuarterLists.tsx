import { useState } from "react";
import type { CardParams } from "@/api/client";
import { useCard, type Row } from "@/api/useCard";
import {
  basisText,
  quarterPartLabel,
  quarterPartWorking,
  quarterRateWorking,
} from "@/insights/quarter";
import { percent } from "@/lib/format";
import { quarterName } from "@/lib/period";
import { DataTable, type Column } from "./DataTable";
import { dealColumns, money } from "./dealColumns";
import { ListDialog } from "./ListDialog";

/** The deals one part of the quarter-end forecast counts, headed by the sum they make. */
export function QuarterDeals({
  row,
  params,
  onClose,
}: {
  /** The part's row on the quarter-end forecast card. */
  row: Row;
  /** The card's own filters, so the list matches its figures. */
  params: CardParams;
  onClose: () => void;
}) {
  const q = useCard("quarter_forecast_deals", params);
  const part = String(row.part);
  const fresh = part === "new_business";
  const title = quarterPartLabel(part);
  const rows = (q.data ?? []).filter((r) => r.part === part);
  const columns: Column[] = [
    ...dealColumns.slice(0, 2),
    {
      ...dealColumns[2]!,
      label: fresh || part === "won" ? "Won value" : "Deal value",
    },
    fresh
      ? {
          key: "basis_quarter_start",
          label: "Won in",
          render: (r) => quarterName(r.basis_quarter_start),
        }
      : {
          key: "rate",
          label: "Chance by quarter end",
          render: (r) => percent(r.rate),
        },
    {
      key: "value_usd",
      label: "Counted",
      render: (r) => money(r.value_usd),
    },
    { key: "close_date", label: "Close date" },
  ];
  return (
    <ListDialog
      title={title}
      working={quarterPartWorking(row)}
      note={
        fresh
          ? `Deals won in ${basisText(row)} that weren't won or open and due ${String(row.days_in)} days into their quarter. Each counts as its won value ÷ ${String(row.quarters_used)}, so together they make the average.`
          : "The counted column adds up to the figure above."
      }
      query={q}
      onClose={onClose}
    >
      <DataTable
        key={part}
        caption={`${title}: deals`}
        rowKey="opportunity_id"
        rows={rows}
        columns={columns}
        explore={{
          search: ["account_name", "owner_name"],
          searchLabel: "Search company or owner",
          file: `quarter_end_forecast_${part}_deals`,
        }}
      />
    </ListDialog>
  );
}

const RESULTS = [
  { key: "all", label: "All" },
  { key: "won_in_quarter", label: "Won by quarter end" },
  { key: "not", label: "Not won by then" },
] as const;
const RESULT_TEXT: Record<string, string> = {
  won_in_quarter: "Won by quarter end",
  won_later: "Won in a later quarter",
  lost: "Lost",
  open: "Still open",
};

/** The deals a stage's chance of winning by quarter end is measured on, and what became of them. */
export function QuarterRateDeals({
  row,
  onClose,
}: {
  /** The stage's row on the quarter-end forecast card. */
  row: Row;
  onClose: () => void;
}) {
  const q = useCard("quarter_rate_deals", {});
  const [result, setResult] = useState<(typeof RESULTS)[number]["key"]>("all");
  const stage = String(row.part);
  const rows = (q.data ?? []).filter(
    (r) =>
      r.stage === stage &&
      (result === "all" ||
        (result === "won_in_quarter") === (r.outcome === "won_in_quarter")),
  );
  const title = `${quarterPartLabel(stage)}: chance of winning by quarter end`;
  const columns: Column[] = [
    ...dealColumns.slice(0, 2),
    { ...dealColumns[2]!, label: "Deal value then" },
    {
      key: "quarter_start",
      label: "Quarter",
      render: (r) => quarterName(r.quarter_start),
    },
    {
      key: "outcome",
      label: "Result",
      render: (r) => RESULT_TEXT[String(r.outcome)] ?? "",
    },
    { key: "close_date", label: "Close date" },
  ];
  return (
    <ListDialog
      title={title}
      working={quarterRateWorking(row)}
      note={`Every deal open in ${quarterPartLabel(stage)} and due by its quarter's end, ${String(row.days_in)} days into each quarter, across the whole company.`}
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
        // A deal can be counted in more than one quarter, so rows keep their order as key.
        rows={rows}
        columns={columns}
        explore={{
          search: ["account_name", "owner_name"],
          searchLabel: "Search company or owner",
          file: `${stage}_quarter_end_rate_deals`,
        }}
      />
    </ListDialog>
  );
}

import type { CardParams } from "@/api/client";
import { useCard, type Row } from "@/api/useCard";
import { partWorking } from "@/insights/overview";
import { percent } from "@/lib/format";
import { partLabel } from "./CompositionBar";
import { DataTable, type Column } from "./DataTable";
import { dealColumns, money } from "./dealColumns";
import { ListDialog } from "./ListDialog";

/**
 * The deals behind a part of the weighted forecast, headed by the sum they make: searchable,
 * sortable and downloadable.
 */
export function ForecastDeals({
  part,
  row,
  params,
  periodText,
  onClose,
}: {
  /** A part's key, or "all". */
  part: string;
  /** The part's row on the composition card (any row for "all"), for the sum. */
  row: Row;
  /** The composition card's own filters, so the list matches its figures. */
  params: CardParams;
  periodText: string;
  onClose: () => void;
}) {
  const q = useCard("composition_deals", params);
  const title = part === "all" ? "Weighted forecast" : partLabel(part);
  const rows = (q.data ?? []).filter((r) => part === "all" || r.part === part);
  const columns: Column[] = [
    ...dealColumns.slice(0, 2),
    ...(part === "all"
      ? [
          {
            key: "part",
            label: "Part",
            render: (r: Row) => partLabel(r.part),
          },
        ]
      : []),
    ...dealColumns.slice(2),
    {
      key: "win_probability",
      label: "Chance of winning",
      render: (r) => percent(r.win_probability),
    },
    {
      key: "counted_usd",
      label: "Counted",
      render: (r) => money(r.counted_usd),
    },
    { key: "close_date", label: "Close date" },
  ];
  return (
    <ListDialog
      title={title}
      working={partWorking(row, part)}
      note={`Deals with a close date in the period (${periodText}). The counted column adds up to the figure above.`}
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
          file: `weighted_forecast_${part}_deals`,
        }}
      />
    </ListDialog>
  );
}

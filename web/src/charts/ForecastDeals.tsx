import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { SNAPSHOT, type CardParams } from "@/api/client";
import { useCard, type Row } from "@/api/useCard";
import { AccountLink } from "@/components/AccountLink";
import { InWindow } from "@/components/FocusCard";
import { partWorking } from "@/insights/overview";
import { currency, percent, toNumber } from "@/lib/format";
import { partLabel } from "./CompositionBar";
import { DataTable, type Column } from "./DataTable";

/**
 * The deals behind a part of the forecast, headed by the sum they make: searchable, sortable and
 * downloadable.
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
  const title = part === "all" ? "Forecast" : partLabel(part);
  const rows = (q.data ?? []).filter((r) => part === "all" || r.part === part);
  const money = (v: unknown) => currency(v, { compact: false });
  const columns: Column[] = [
    {
      key: "account_name",
      label: "Company",
      render: (r) => {
        const name = String(r.account_name ?? "Unknown company");
        return SNAPSHOT || !r.account_id ? (
          name
        ) : (
          <AccountLink id={String(r.account_id)} name={name} />
        );
      },
    },
    { key: "owner_name", label: "Owner" },
    ...(part === "all"
      ? [
          {
            key: "part",
            label: "Part",
            render: (r: Row) => partLabel(r.part),
          },
        ]
      : []),
    {
      key: "amount_usd",
      label: "Deal value",
      render: (r) =>
        toNumber(r.amount_usd) === null ? "No amount" : money(r.amount_usd),
    },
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
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="shadow-card fixed inset-x-3 top-1/2 z-40 mx-auto flex max-h-[calc(100dvh-1.5rem)] max-w-5xl -translate-y-1/2 flex-col gap-3 overflow-auto rounded-xl border bg-card p-5 outline-none sm:inset-x-8"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-xl tracking-tight">
                {title}
              </Dialog.Title>
              <p className="text-sm font-medium">{partWorking(row, part)}</p>
              <p className="text-xs text-muted-foreground">
                Deals with a close date in the period ({periodText}). The
                counted column adds up to the figure above.
              </p>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          {q.isPending ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          ) : q.isError ? (
            <p className="py-16 text-center text-sm text-destructive">
              {q.error instanceof Error
                ? q.error.message
                : "This list couldn't load. Try again later."}
            </p>
          ) : (
            <InWindow>
              <DataTable
                key={part}
                caption={`${title}: deals`}
                rowKey="opportunity_id"
                rows={rows}
                columns={columns}
                explore={{
                  search: ["account_name", "owner_name"],
                  searchLabel: "Search company or owner",
                  file: `forecast_${part}_deals`,
                }}
              />
            </InWindow>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

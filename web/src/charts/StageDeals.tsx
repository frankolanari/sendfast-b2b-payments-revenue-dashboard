import { ArrowDown, ArrowUp, Download, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { SNAPSHOT, type CardParams } from "@/api/client";
import { useCard } from "@/api/useCard";
import { AccountLink } from "@/components/AccountLink";
import { inputClass } from "@/components/Field";
import { count, currency, day } from "@/lib/format";
import {
  LEADS,
  OUTCOME_VIEWS,
  search,
  sortRows,
  sourceRows,
  stageRows,
  viewsFor,
  TRANSACTING,
  WON,
  type OutcomeView,
  type SortKey,
  type StageRow,
  type StageView,
} from "@/lib/funnelDeals";
import { Bone, Skeleton, TableBones } from "@/components/Skeleton";
import { downloadCsv } from "./ChartCard";

type Direction = "asc" | "desc";

/**
 * A list of records behind a chart: searchable by company or owner, sortable by any column, and
 * downloadable as shown. The funnel and Source performance open it.
 */
function RecordList<View extends string>({
  title,
  note,
  views,
  start,
  rowsFor,
  dateLabel,
  withStage = false,
  query: q,
  onClose,
}: {
  title: string;
  /** What the records are. */
  note: string;
  views: { key: View; label: string }[];
  start: View;
  rowsFor: (view: View) => StageRow[];
  dateLabel: string;
  withStage?: boolean;
  query: ReturnType<typeof useCard>;
  onClose: () => void;
}) {
  const [view, setView] = useState<View>(start);
  const [typed, setTyped] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; direction: Direction }>({
    key: "entered",
    direction: "desc",
  });
  const rows = sortRows(search(rowsFor(view), typed), sort.key, sort.direction);
  const columns: { key: SortKey; label: string; number?: boolean }[] = [
    { key: "company", label: "Company" },
    { key: "owner", label: "Owner" },
    { key: "amount", label: "Deal size", number: true },
    ...(withStage ? [{ key: "stage" as const, label: "Stage" }] : []),
    { key: "entered", label: dateLabel },
    { key: "status", label: "Status" },
  ];
  // A new column opens with names A to Z, and money and dates largest and newest first.
  const by = (key: SortKey) =>
    setSort((s) => ({
      key,
      direction:
        s.key === key
          ? s.direction === "asc"
            ? "desc"
            : "asc"
          : key === "amount" || key === "entered"
            ? "desc"
            : "asc",
    }));
  const viewName = views.find((v) => v.key === view)!.label;
  const save = () =>
    downloadCsv(
      `${title} ${viewName}`,
      rows.map((r) => ({
        Company: r.company,
        Owner: r.owner,
        "Deal size (USD)": r.amount,
        ...(withStage ? { Stage: r.stage } : {}),
        [dateLabel]: r.entered,
        Status: r.status,
      })),
    );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="shadow-card fixed inset-x-3 top-1/2 z-40 mx-auto flex max-h-[calc(100dvh-1.5rem)] max-w-5xl -translate-y-1/2 flex-col rounded-xl border bg-card p-5 outline-none sm:inset-x-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-xl tracking-tight">
                {title}
              </Dialog.Title>
              <p className="text-xs text-muted-foreground">{note}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={save}
                disabled={!rows.length}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-ink-secondary hover:bg-foreground/10 hover:text-foreground disabled:opacity-50"
              >
                <Download className="size-3.5" aria-hidden />
                Download CSV
              </button>
              <Dialog.Close
                aria-label="Close"
                className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </Dialog.Close>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label="Search company or owner"
              placeholder="Search company or owner"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className={`${inputClass} w-64 max-w-full`}
            />
            {views.length > 1 && (
              <div
                role="group"
                aria-label="Show"
                className="inline-flex flex-wrap rounded-lg bg-foreground/5 p-0.5 text-sm"
              >
                {views.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    aria-pressed={view === v.key}
                    onClick={() => setView(v.key)}
                    className={`rounded-md px-3 py-1 ${view === v.key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}
            <p role="status" className="ml-auto text-sm text-muted-foreground">
              {q.isPending ? (
                <Bone className="h-4 w-24" />
              ) : (
                `${count(rows.length)} ${rows.length === 1 ? "record" : "records"}`
              )}
            </p>
          </div>

          <div
            className="scroll-cue mt-3 min-h-0 flex-1 overflow-auto rounded-lg border"
            tabIndex={0}
            role="region"
            aria-label={`${title}: list`}
          >
            {q.isPending ? (
              <Skeleton className="p-3">
                <TableBones rows={7} columns={6} />
              </Skeleton>
            ) : q.isError ? (
              <p className="py-16 text-center text-sm text-destructive">
                {q.error instanceof Error
                  ? q.error.message
                  : "This list couldn't load. Try again later."}
              </p>
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">
                  {title}: {viewName}
                </caption>
                <thead className="sticky top-0 bg-card">
                  <tr className="border-b">
                    {columns.map((c) => {
                      const on = sort.key === c.key;
                      const Arrow =
                        sort.direction === "asc" ? ArrowUp : ArrowDown;
                      return (
                        <th
                          key={c.key}
                          scope="col"
                          aria-sort={
                            on
                              ? sort.direction === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          className={`px-3 py-2 font-medium text-muted-foreground ${c.number ? "text-right" : "text-left"}`}
                        >
                          <button
                            type="button"
                            onClick={() => by(c.key)}
                            className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground ${on ? "text-foreground" : ""}`}
                          >
                            {c.label}
                            {on && <Arrow className="size-3" aria-hidden />}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-border/60 hover:bg-foreground/5"
                    >
                      <th
                        scope="row"
                        className="px-3 py-2 text-left font-medium"
                      >
                        {SNAPSHOT || !r.accountId ? (
                          r.company
                        ) : (
                          <AccountLink id={r.accountId} name={r.company} />
                        )}
                      </th>
                      <td className="px-3 py-2">{r.owner}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {r.amount === null
                          ? "–"
                          : currency(r.amount, { compact: false })}
                      </td>
                      {withStage && <td className="px-3 py-2">{r.stage}</td>}
                      <td className="whitespace-nowrap px-3 py-2">
                        {r.entered ? day(r.entered) : "–"}
                      </td>
                      <td className="px-3 py-2">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!q.isPending && !q.isError && !rows.length && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Nothing to list here.
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The list behind one funnel step: who dropped off, who is still there, or all who reached it. */
export function StageDeals({
  rank,
  stage,
  start,
  params,
  periodText,
  onClose,
}: {
  rank: number;
  /** The step's name: "Negotiation". */
  stage: string;
  /** The list it opens on. */
  start: StageView;
  /** The funnel's own filters, so the list matches its figures. */
  params: CardParams;
  periodText: string;
  onClose: () => void;
}) {
  const q = useCard("funnel_deals", params);
  return (
    <RecordList
      title={stage}
      note={`Leads created ${periodText}, followed to their deals`}
      views={viewsFor(rank)}
      start={start}
      rowsFor={(view) => stageRows(q.data ?? [], rank, view)}
      dateLabel={
        rank === LEADS
          ? "Created"
          : rank === WON
            ? "Won on"
            : rank === TRANSACTING
              ? "First payment"
              : "Entered stage"
      }
      query={q}
      onClose={onClose}
    />
  );
}

/** The deals behind what is picked on Source performance. */
export function SourceDeals({
  title,
  dimension,
  group,
  start,
  params,
  periodText,
  onClose,
}: {
  title: string;
  dimension: string;
  /** The picked group's key; none lists every group. */
  group?: string;
  start: OutcomeView;
  params: CardParams;
  periodText: string;
  onClose: () => void;
}) {
  const q = useCard("source_deals", params);
  return (
    <RecordList
      title={title}
      note={`Deals created ${periodText}`}
      views={OUTCOME_VIEWS}
      start={start}
      rowsFor={(view) => sourceRows(q.data ?? [], dimension, group, view)}
      dateLabel="Entered stage"
      withStage
      query={q}
      onClose={onClose}
    />
  );
}

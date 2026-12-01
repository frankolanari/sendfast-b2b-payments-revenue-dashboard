import { AlertTriangle, CheckCircle2, Eye, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { SNAPSHOT, type CardParams } from "@/api/client";
import { useCard, type Row } from "@/api/useCard";
import { AccountLink } from "@/components/AccountLink";
import { InWindow } from "@/components/FocusCard";
import { count, percent, toNumber } from "@/lib/format";
import { DataTable } from "./DataTable";

const STATUS = [
  {
    key: "healthy",
    label: "Healthy",
    color: "var(--status-good)",
    Icon: CheckCircle2,
  },
  { key: "watch", label: "Watch", color: "var(--status-warning)", Icon: Eye },
  {
    key: "at_risk",
    label: "At risk",
    color: "var(--status-critical)",
    Icon: AlertTriangle,
  },
] as const;

type Status = (typeof STATUS)[number]["key"] | "all";

/** The accounts behind one status: searchable, sortable and downloadable. */
function HealthAccounts({
  start,
  params,
  note,
  onClose,
}: {
  start: Status;
  /** The health card's own filters, so the list matches its figures. */
  params: CardParams;
  note: string;
  onClose: () => void;
}) {
  const q = useCard("health_accounts", params);
  const [status, setStatus] = useState<Status>(start);
  const all = q.data ?? [];
  const of = (key: Status) =>
    key === "all" ? all : all.filter((r) => r.health_status === key);
  const choices: { key: Status; label: string }[] = [
    ...STATUS,
    { key: "all", label: "All" },
  ];
  const name = choices.find((c) => c.key === status)!.label;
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
                Account health
              </Dialog.Title>
              <p className="text-xs text-muted-foreground">{note}</p>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          <div
            role="group"
            aria-label="Status"
            className="inline-flex flex-wrap self-start rounded-lg bg-foreground/5 p-0.5 text-sm"
          >
            {choices.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={status === c.key}
                onClick={() => setStatus(c.key)}
                className={`rounded-md px-3 py-1 ${status === c.key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
              >
                {c.label}
                {q.data ? ` · ${count(of(c.key).length)}` : ""}
              </button>
            ))}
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
                key={status}
                rows={of(status)}
                rowKey="account_id"
                caption={`Accounts: ${name}`}
                explore={{
                  search: ["account_name", "rep_name"],
                  searchLabel: "Search company or owner",
                  file: `accounts-${name.toLowerCase().replace(/ /g, "-")}`,
                }}
                columns={[
                  {
                    key: "account_name",
                    label: "Company",
                    render: (r) =>
                      SNAPSHOT ? (
                        String(r.account_name)
                      ) : (
                        <AccountLink id={r.account_id} name={r.account_name} />
                      ),
                  },
                  { key: "rep_name", label: "Owner" },
                  { key: "segment" },
                  { key: "health_score", label: "Health score" },
                  { key: "failure_rate", label: "Failure rate" },
                  { key: "volume_trend", label: "Volume vs 3-month avg" },
                  { key: "net_revenue_usd", label: "Revenue this month" },
                ]}
              />
            </InWindow>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * One stacked bar of account health. State colours always come with an icon and a label. A part of
 * the bar, or its card underneath, opens the accounts in that status (owner, 2026-12-01).
 */
export function StatusBar({
  rows,
  params,
  note,
}: {
  rows: Row[];
  params: CardParams;
  note: string;
}) {
  const [opened, setOpened] = useState<Status | null>(null);
  const n = (k: string) =>
    toNumber(rows.find((r) => r.health_status === k)?.accounts) ?? 0;
  const total = STATUS.reduce((a, s) => a + n(s.key), 0);
  return (
    <div>
      <div className="flex h-8 w-full gap-0.5 overflow-hidden rounded-lg">
        {STATUS.filter((s) => n(s.key) > 0).map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setOpened(s.key)}
            aria-label={`${s.label} share of the bar: see accounts`}
            title={`${s.label}: see accounts`}
            className="h-full outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            style={{
              width: `${(n(s.key) / total) * 100}%`,
              // A small share stays wide enough to click.
              minWidth: "0.75rem",
              background: s.color,
            }}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {STATUS.map(({ key, label, color, Icon }) => (
          <li key={key} className="flex">
            <button
              type="button"
              onClick={() => setOpened(key)}
              aria-label={`${label}: see accounts`}
              className="w-full rounded-lg border px-3 py-2 text-left outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <Icon className="size-3.5" style={{ color }} aria-hidden />
                {label}
              </span>
              <span className="mt-1 block font-display text-2xl">
                {count(n(key))}
              </span>
              <span className="block text-xs text-muted-foreground">
                {total ? percent(n(key) / total) : "–"} of live accounts
              </span>
            </button>
          </li>
        ))}
      </ul>
      {opened && (
        <HealthAccounts
          start={opened}
          params={params}
          note={note}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  );
}

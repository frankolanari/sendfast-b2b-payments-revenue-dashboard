import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { useCard, type Row } from "@/api/useCard";
import { Avatar } from "@/components/Avatar";
import { InWindow } from "@/components/FocusCard";
import { Skeleton, TableBones } from "@/components/Skeleton";
import { cap } from "@/insights/common";
import { NOW_TEXT } from "@/lib/cohortAccounts";
import { count, currency, day, percent } from "@/lib/format";
import { DataTable, type Column } from "./DataTable";
import { dealColumns, money } from "./dealColumns";

type Tab = "accounts" | "deals" | "leads";
const STEP = [
  "No deal",
  "Discovery",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
];
const dated = (v: unknown) => (v ? day(v) : "–");
const company = dealColumns[0]!;

const ACCOUNTS: Column[] = [
  company,
  { key: "segment", label: "Segment", render: (r) => cap(r.segment) },
  { key: "industry", label: "Industry" },
  {
    key: "is_customer",
    label: "Customer",
    render: (r) =>
      r.is_customer === true
        ? r.live_date
          ? `Live since ${day(r.live_date)}`
          : "Not live yet"
        : "Prospect",
  },
  {
    key: "churn_type",
    label: "Now",
    render: (r) => (r.is_customer === true ? NOW_TEXT(r.churn_type) : "–"),
  },
  {
    key: "net_revenue_12m_usd",
    label: "Net revenue, 12 months",
    render: (r) => money(r.net_revenue_12m_usd),
  },
  {
    key: "open_pipeline_usd",
    label: "Open deals",
    render: (r) => `${count(r.open_deals)} · ${currency(r.open_pipeline_usd)}`,
  },
  {
    key: "won_usd",
    label: "Won",
    render: (r) => `${count(r.won_deals)} · ${currency(r.won_usd)}`,
  },
];

const DEALS: Column[] = [
  company,
  {
    key: "amount_usd",
    label: "Deal value",
    render: (r) => (r.amount_usd === null ? "No amount" : money(r.amount_usd)),
  },
  { key: "stage", label: "Stage", render: (r) => cap(r.stage) },
  {
    key: "outcome",
    label: "Outcome",
    render: (r) =>
      r.outcome === "won"
        ? r.is_activated === true
          ? "Won · transacting"
          : "Won · not yet transacting"
        : cap(r.outcome),
  },
  {
    key: "entered_date",
    label: "Entered stage",
    render: (r) => dated(r.entered_date),
  },
  {
    key: "lead_source",
    label: "Lead source",
    render: (r) => cap(r.lead_source),
  },
];

const LEADS: Column[] = [
  company,
  {
    key: "created_date",
    label: "Created",
    render: (r) => dated(r.created_date),
  },
  {
    key: "stage_reached",
    label: "Got as far as",
    render: (r) =>
      r.is_activated === true
        ? "Transacting"
        : (STEP[Number(r.stage_reached)] ?? ""),
  },
  {
    key: "outcome",
    label: "Deal",
    render: (r) => (r.outcome ? cap(r.outcome) : "–"),
  },
  {
    key: "amount_usd",
    label: "Deal value",
    render: (r) => (r.amount_usd === null ? "–" : money(r.amount_usd)),
  },
];

/**
 * Everything one rep owns (owner, 2026-12-02), in a window over the Team page: their accounts,
 * their deals and the leads they worked, each searchable, sortable and downloadable. Lists are
 * all time; the heading repeats the scorecard's figures for the period.
 */
export function RepBook({ rep, onClose }: { rep: Row; onClose: () => void }) {
  const id = String(rep.rep_id);
  const name = String(rep.rep_name);
  const [tab, setTab] = useState<Tab>("accounts");
  const accounts = useCard("rep_accounts", { owner_id: id });
  const deals = useCard("source_deals", { owner_id: id });
  const leads = useCard("funnel_deals", { owner_id: id });
  const lists = {
    accounts: {
      q: accounts,
      columns: ACCOUNTS,
      label: "Accounts",
      key: "account_id",
    },
    deals: { q: deals, columns: DEALS, label: "Deals", key: "opportunity_id" },
    leads: { q: leads, columns: LEADS, label: "Leads", key: "lead_id" },
  } as const;
  const on = lists[tab];
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="shadow-card fixed inset-x-3 top-1/2 z-40 mx-auto flex max-h-[calc(100dvh-1.5rem)] max-w-6xl -translate-y-1/2 flex-col gap-4 overflow-auto rounded-xl border bg-card p-5 outline-none sm:inset-x-8"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-4">
              <Avatar id={id} name={name} size="lg" />
              <div>
                <Dialog.Title className="font-display text-xl tracking-tight">
                  {name}
                </Dialog.Title>
                <p className="text-sm text-muted-foreground">
                  {cap(rep.team)} team
                </p>
              </div>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[
              ["Won in the period", currency(rep.won_usd)],
              ["Weighted forecast", currency(rep.forecast_usd)],
              [
                "Win rate",
                `${percent(rep.win_rate, 0)} of ${count(rep.closed_deals)} closed`,
              ],
              ["Open deals today", count(rep.open_deals)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-foreground/5 px-3 py-2">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div
            role="group"
            aria-label="Show"
            className="inline-flex self-start rounded-lg bg-foreground/5 p-0.5 text-sm"
          >
            {(Object.keys(lists) as Tab[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className={`rounded-md px-3 py-1 ${tab === k ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
              >
                {lists[k].label}
                {lists[k].q.data ? ` ${count(lists[k].q.data.length)}` : ""}
              </button>
            ))}
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            {tab === "accounts"
              ? "Accounts this rep owns. Net revenue is the 12 months to Oct 31, 2026; open deals and wins are all time."
              : tab === "deals"
                ? "Every deal this rep owns, all time, where it stands now."
                : "Every lead followed to a deal this rep owns (or, with no deal yet, on an account they own), all time."}
          </p>
          {on.q.isPending ? (
            <Skeleton className="py-2">
              <TableBones rows={7} columns={5} />
            </Skeleton>
          ) : on.q.isError ? (
            <p className="py-16 text-center text-sm text-destructive">
              This list couldn't load. Try again later.
            </p>
          ) : (
            <InWindow>
              <DataTable
                key={tab}
                caption={`${name}: ${on.label.toLowerCase()}`}
                rowKey={on.key}
                rows={on.q.data ?? []}
                columns={on.columns}
                explore={{
                  search: ["account_name"],
                  searchLabel: "Search company",
                  file: `${name.replace(/\s+/g, "_")}_${tab}`,
                }}
              />
            </InWindow>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

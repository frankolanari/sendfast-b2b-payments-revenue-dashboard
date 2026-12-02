import { useState } from "react";
import type { CardParams } from "@/api/client";
import { useCard, type Row } from "@/api/useCard";
import {
  accountsInCell,
  cohortHistory,
  NOW_TEXT,
  STATUS_TEXT,
  type CohortView,
} from "@/lib/cohortAccounts";
import { calendarWindow } from "@/lib/cohort";
import { count, currency, day, month, percent, toNumber } from "@/lib/format";
import { DataTable, type Column } from "./DataTable";
import { dealColumns, money } from "./dealColumns";
import { ListDialog } from "./ListDialog";

const company = dealColumns[0]!;
const owner = dealColumns[1]!;
const dated = (v: unknown) => (v ? day(v) : "–");

function Views({
  views,
  view,
  onChange,
}: {
  views: { key: CohortView; label: string }[];
  view: CohortView;
  onChange: (v: CohortView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="inline-flex flex-wrap self-start rounded-lg bg-foreground/5 p-0.5 text-sm"
    >
      {views.map((v) => (
        <button
          key={v.key}
          type="button"
          aria-pressed={view === v.key}
          onClick={() => onChange(v.key)}
          className={`rounded-md px-3 py-1 ${view === v.key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

/**
 * One square of the cohort grid (owner, 2026-12-02): the cohort's accounts as they stood in that
 * month since go-live, headed by the square's own working.
 */
export function CohortCellAccounts({
  cell,
  params,
  onClose,
}: {
  /** The square's row on the cohort grid. */
  cell: Row;
  params: CardParams;
  onClose: () => void;
}) {
  const q = useCard("cohort_accounts", params);
  const [view, setView] = useState<CohortView>("all");
  const cohort = String(cell.cohort_quarter);
  const m = toNumber(cell.months_since_live) ?? 0;
  const rows = accountsInCell(q.data ?? [], cohort, m, view);
  const nrr =
    m > 1 && toNumber(cell.nrr) !== null
      ? ` · revenue ${currency(cell.net_revenue_usd)} against ${currency(cell.base_revenue_usd)} in month 1 = ${percent(cell.nrr)} NRR`
      : "";
  // What answers "was it active then?" comes first, so a phone shows it without scrolling.
  const columns: Column[] = [
    company,
    {
      key: "month_status",
      label: `Status in month ${m}`,
      render: (r) => STATUS_TEXT[String(r.month_status)] ?? "",
    },
    {
      key: "last_payment_date",
      label: "Last payment by then",
      render: (r) => dated(r.last_payment_date),
    },
    {
      key: "month_start",
      label: `Month ${m}`,
      render: (r) => month(r.month_start),
    },
    {
      key: "net_revenue_usd",
      label: `Revenue, month ${m}`,
      render: (r) => money(r.net_revenue_usd),
    },
    ...(m >= 1
      ? [
          {
            key: "base_revenue_usd",
            label: "Revenue, month 1",
            render: (r: Row) =>
              toNumber(r.base_revenue_usd) === null
                ? "–"
                : money(r.base_revenue_usd),
          },
        ]
      : []),
    {
      key: "active_months_to_date",
      label: "Months active",
      render: (r) => `${count(r.active_months_to_date)} of ${m + 1}`,
    },
    { key: "churn_type", label: "Now", render: (r) => NOW_TEXT(r.churn_type) },
    owner,
    { key: "live_date", label: "Went live", render: (r) => dated(r.live_date) },
  ];
  return (
    <ListDialog
      title={`${cohort} · month ${m}`}
      working={`${count(cell.active_accounts)} of ${count(cell.cohort_accounts)} accounts active = ${percent(cell.logo_retention, 0)} logo retention${nrr}`}
      note={`Accounts that went live in ${cohort}, in their month ${m} since go-live (${calendarWindow(cohort, m)}). Active: paid that month with the contract still running. Quiet: no payment that month, contract still running. Each column is as it stood then, except Now.`}
      query={q}
      onClose={onClose}
    >
      <Views
        views={[
          { key: "all", label: `All ${count(cell.cohort_accounts)}` },
          { key: "active", label: `Active ${count(cell.active_accounts)}` },
          {
            key: "inactive",
            label: `Not active ${count(cell.inactive_accounts)}`,
          },
        ]}
        view={view}
        onChange={setView}
      />
      <DataTable
        key={view}
        caption={`${cohort} month ${m}: accounts`}
        rowKey="account_id"
        rows={rows}
        columns={columns}
        explore={{
          search: ["account_name", "owner_name"],
          searchLabel: "Search company or owner",
          file: `cohort_${cohort}_month_${m}_accounts`,
        }}
      />
    </ListDialog>
  );
}

/** Each month since go-live as a square, filled when the account was active. */
function Strip({ months }: { months: Row[] }) {
  const label = months
    .map(
      (r) =>
        `M${String(r.months_since_live)} ${STATUS_TEXT[String(r.month_status)]?.toLowerCase() ?? ""}`,
    )
    .join(", ");
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5">
      {months.map((r) => (
        <span
          key={String(r.months_since_live)}
          title={`Month ${String(r.months_since_live)}: ${STATUS_TEXT[String(r.month_status)] ?? ""}`}
          className={`size-3 rounded-sm ${r.is_active === true ? "bg-chart-1" : "bg-foreground/15"}`}
        />
      ))}
    </span>
  );
}

/** A whole cohort: every account, month by month since go-live, and how it stands now. */
export function CohortHistory({
  cohort,
  params,
  onClose,
}: {
  cohort: string;
  params: CardParams;
  onClose: () => void;
}) {
  const q = useCard("cohort_accounts", params);
  const [view, setView] = useState<CohortView>("all");
  const rows = cohortHistory(q.data ?? [], cohort, view);
  const columns: Column[] = [
    company,
    {
      key: "history",
      label: "Months since go-live (M0 first)",
      render: (r) => <Strip months={r.months as Row[]} />,
    },
    {
      key: "active_months",
      label: "Months active",
      render: (r) => `${count(r.active_months)} of ${count(r.months_seen)}`,
    },
    { key: "churn_type", label: "Now", render: (r) => NOW_TEXT(r.churn_type) },
    {
      key: "last_payment_date",
      label: "Last payment",
      render: (r) => dated(r.last_payment_date),
    },
    owner,
    { key: "live_date", label: "Went live", render: (r) => dated(r.live_date) },
  ];
  return (
    <ListDialog
      title={cohort}
      working={`${count(rows.length)} ${view === "all" ? "accounts" : view === "active" ? "accounts active now" : "accounts churned since"} · months 0 to 12 since go-live`}
      note={`Accounts that went live in ${cohort}. A filled square is a month the account paid with its contract running. Last payment is as of the latest month shown.`}
      query={q}
      onClose={onClose}
    >
      <Views
        views={[
          { key: "all", label: "All" },
          { key: "active", label: "Active now" },
          { key: "inactive", label: "Not active now" },
        ]}
        view={view}
        onChange={setView}
      />
      <DataTable
        key={view}
        caption={`${cohort}: accounts month by month`}
        rowKey="account_id"
        rows={rows}
        columns={columns}
        explore={{
          search: ["account_name", "owner_name"],
          searchLabel: "Search company or owner",
          file: `cohort_${cohort}_accounts`,
        }}
      />
    </ListDialog>
  );
}

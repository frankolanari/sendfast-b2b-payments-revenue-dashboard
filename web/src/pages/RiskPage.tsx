import { fromParam } from "@/lib/multiSelect";
import { useState } from "react";
import type { CardSlug } from "@/api/cards.generated";
import { useCard, type Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard, Figures } from "@/charts/ChartCard";
import { DataTable } from "@/charts/DataTable";
import { KpiTile } from "@/charts/KpiTile";
import { RateMatrix } from "@/charts/RateMatrix";
import { StatusBar } from "@/charts/StatusBar";
import { TrendLine } from "@/charts/TrendLine";
import { AccountLink } from "@/components/AccountLink";
import { CardFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { Section } from "@/components/Section";
import { num } from "@/insights/common";
import {
  atRiskFigures,
  concentrationFigures,
  corridorFigures,
  disputeFigures,
  healthFigures,
  railFigures,
  riskByRepFigures,
} from "@/insights/figures";
import { count, currency, day, month, percent, toNumber } from "@/lib/format";
import { quarterWindow } from "@/lib/period";
import {
  cardParams,
  ignoredFilters,
  periodOf,
  useChartCard,
  useCrossFilter,
  useFilters,
} from "@/state/filters";

export function RiskPage() {
  const [f] = useFilters();
  const cross = useCrossFilter();
  const p = (slug: CardSlug) => cardParams(slug, f);
  const skip = (...slugs: CardSlug[]) => ignoredFilters(slugs, f);
  const periodLabel = periodOf(f).label;
  // Month-based cards fall back to their fixed default month (Oct 2026) on "All time".
  const monthOf = (card: { f: typeof f }) =>
    month(cardParams("health_mix", card.f).date_to ?? "2026-10-31");
  const asOfMonth = monthOf({ f });
  const snapshot = (card: { f: typeof f }) =>
    `Status in ${monthOf(card)} (the period's last month)`;

  const atRisk = useChartCard("accounts_at_risk", "at_risk");
  const [tab, setTab] = useState<"customers" | "deals">("customers");
  // Deals are watched for the quarter the card's period ends in; past-due ones whatever it is.
  const quarterStart = cardParams("pipeline_movement", atRisk.f).quarter_start!;
  const quarter = quarterWindow(quarterStart);
  const quarterName = `Q${Math.floor((Number(quarterStart.slice(5, 7)) - 1) / 3) + 1} ${quarterStart.slice(0, 4)}`;
  const flagged = useCard("attention_deals", {
    ...cardParams("attention_deals", atRisk.f),
    date_from: quarter.from,
    date_to: quarter.to,
  });
  const flaggedRows: Row[] = (flagged.data ?? []).map((r) => ({
    ...r,
    amount_usd: toNumber(r.amount_usd),
    why:
      r.reason === "past_due"
        ? "Past close date"
        : `Date moved ${count(r.close_date_moves)} times`,
  }));
  const dealCount = (reason: string) =>
    count(flaggedRows.find((r) => r.reason === reason)?.reason_deals ?? 0);
  const top = useChartCard("top_accounts", "concentration");
  const concentration = useChartCard("top10_concentration", "concentration");
  const health = useChartCard("health_mix", "health");
  const byRep = useChartCard("revenue_at_risk_by_rep", "risk_by_rep");
  const corridors = useChartCard("failure_rate_by_corridor", "corridors");
  const rails = useChartCard("corridor_rail_failures", "rails");
  const disputes = useChartCard("dispute_rate_by_month", "disputes");

  /** A chart's own filter button and the page filters its query can't apply. */
  const own = (
    slug: CardSlug,
    chart: string,
    name: string,
    card: { f: typeof f },
  ) => ({
    ignores: ignoredFilters([slug], card.f),
    filter: <CardFilter slugs={[slug]} chart={chart} name={name} />,
  });

  const atRiskI = atRiskFigures(atRisk.query.data ?? []);
  const healthI = healthFigures(health.query.data ?? []);
  const repI = riskByRepFigures(byRep.query.data ?? []);
  const corridorI = corridorFigures(corridors.query.data ?? []);
  const railI = railFigures(rails.query.data ?? []);
  const topI = concentrationFigures(
    top.query.data ?? [],
    concentration.query.data?.[0]?.top10_share,
  );
  const disputeI = disputeFigures(disputes.query.data ?? []);

  // Failure lines: one value per corridor per month. The filtered corridors (or, with none chosen,
  // the one with the spike) are drawn in the accent; the others stay grey context.
  const months = new Map<string, Row>();
  for (const r of corridors.query.data ?? []) {
    const key = String(r.month);
    const row = months.get(key) ?? { month: key };
    row[String(r.corridor)] = num(r.failure_rate);
    months.set(key, row);
  }
  const chosen = fromParam(corridors.f.corridor);
  const focus = chosen.length
    ? chosen
    : corridorI.corridor
      ? [String(corridorI.corridor)]
      : [];
  const lit = (c: string) => focus.includes(c);
  const names = [
    ...new Set((corridors.query.data ?? []).map((r) => String(r.corridor))),
  ].sort((a, b) => Number(lit(a)) - Number(lit(b)));
  const series = names.map((c) => ({
    key: c,
    label: c,
    color: lit(c) ? "var(--brand-accent)" : "var(--chart-neutral-bar)",
  }));

  return (
    <>
      <FilterBar show={["segment", "corridor", "owner_id"]} />

      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiTile
          slug="revenue_at_risk"
          params={p("revenue_at_risk")}
          label="Revenue at risk"
          column="revenue_at_risk_usd"
          format={(v) => currency(v)}
          note={`Monthly, ${asOfMonth}`}
          ignores={skip("revenue_at_risk")}
        />
        <KpiTile
          slug="health_mix"
          params={p("health_mix")}
          label="Accounts at risk"
          column="accounts"
          pick={(rows) =>
            num(rows.find((r) => r.health_status === "at_risk")?.accounts)
          }
          format={(v) => count(v)}
          note={`In ${asOfMonth}`}
          ignores={skip("health_mix")}
        />
        <KpiTile
          slug="failure_rate"
          params={p("failure_rate")}
          label="Failure rate"
          column="failure_rate"
          format={(v) => percent(v, 2)}
          note={periodLabel}
        />
        <KpiTile
          slug="dispute_return_rate"
          params={p("dispute_return_rate")}
          label="Disputes and returns"
          column="dispute_return_rate"
          format={(v) => percent(v, 2)}
          note={periodLabel}
        />
        <KpiTile
          slug="top10_concentration"
          params={p("top10_concentration")}
          label="Top-10 revenue share"
          column="top10_share"
          format={(v) => percent(v)}
          note={`${periodLabel} · whole months`}
          ignores={skip("top10_concentration")}
        />
      </section>

      <Section title="Who to act on">
        <div className="grid gap-4 [&>*]:min-w-0">
          <ChartCard
            name="Accounts and deals at risk"
            skeleton="table"
            insight={
              <Figures
                items={
                  tab === "customers"
                    ? atRiskI.figures
                    : [
                        {
                          label: "Past close date",
                          value: dealCount("past_due"),
                        },
                        {
                          label: "Date moved twice or more",
                          value: dealCount("moved"),
                        },
                      ]
                }
              />
            }
            note={
              tab === "customers"
                ? `Customers whose money is at risk. ${snapshot(atRisk)}: payment volume under half its 3-month average, or failures above 10%. Open an account to see its story.`
                : `Open deals at risk. Past close date: all, as of Oct 31, 2026. Close date moved twice or more: due in ${quarterName}.`
            }
            query={tab === "customers" ? atRisk.query : flagged}
            isEmpty={false}
            ownDownload
            ignores={ignoredFilters(
              [tab === "customers" ? "accounts_at_risk" : "attention_deals"],
              atRisk.f,
            )}
            filter={
              <CardFilter
                slugs={["accounts_at_risk", "attention_deals"]}
                chart="at_risk"
                name="Accounts and deals at risk"
              />
            }
            actions={
              <div
                role="group"
                aria-label="Show"
                className="inline-flex flex-wrap rounded-lg bg-foreground/5 p-0.5 text-sm"
              >
                {(
                  [
                    ["customers", "Customers at risk", atRisk.query.data],
                    ["deals", "Deals at risk", flagged.data],
                  ] as const
                ).map(([key, label, list]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={tab === key}
                    onClick={() => setTab(key)}
                    className={`rounded-md px-3 py-1 ${tab === key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
                  >
                    {label}
                    {list ? ` · ${count(list.length)}` : ""}
                  </button>
                ))}
              </div>
            }
          >
            {tab === "customers" ? (
              <DataTable
                key="customers"
                rows={atRisk.query.data ?? []}
                rowKey="account_id"
                caption="Customers at risk"
                explore={{
                  search: ["account_name", "rep_name"],
                  searchLabel: "Search company or owner",
                  file: "customers-at-risk",
                }}
                columns={[
                  {
                    key: "account_name",
                    label: "Account",
                    render: (r) => (
                      <AccountLink id={r.account_id} name={r.account_name} />
                    ),
                  },
                  { key: "segment" },
                  { key: "rep_name", label: "Rep" },
                  { key: "risk_reason", label: "Why" },
                  { key: "volume_trend", label: "Volume vs 3-month avg" },
                  { key: "failure_rate" },
                  { key: "revenue_at_risk_usd" },
                ]}
              />
            ) : (
              <DataTable
                key="deals"
                rows={flaggedRows}
                caption="Deals at risk"
                explore={{
                  search: ["account_name", "rep_name"],
                  searchLabel: "Search company or owner",
                  file: "deals-at-risk",
                }}
                columns={[
                  {
                    key: "account_name",
                    label: "Company",
                    render: (r) => (
                      <AccountLink id={r.account_id} name={r.account_name} />
                    ),
                  },
                  { key: "rep_name", label: "Owner" },
                  { key: "why", label: "Why" },
                  {
                    key: "amount_usd",
                    label: "Deal size",
                    render: (r) =>
                      r.amount_usd === null
                        ? "–"
                        : currency(r.amount_usd, { compact: false }),
                  },
                  {
                    key: "close_date",
                    label: "Close date",
                    render: (r) => day(r.close_date),
                  },
                ]}
              />
            )}
          </ChartCard>
          <ChartCard
            name="Revenue concentration"
            skeleton="table"
            insight={<Figures items={topI.figures} />}
            note={`Top 10 accounts by net revenue, ${periodOf(top.f).inline} · whole months`}
            query={top.query}
            {...own(
              "top_accounts",
              "concentration",
              "Revenue concentration",
              top,
            )}
          >
            <ol className="space-y-1.5">
              {(top.query.data ?? []).map((r, i) => (
                <li
                  key={String(r.account_id)}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="w-44 overflow-hidden text-ellipsis whitespace-nowrap">
                    <AccountLink id={r.account_id} name={r.account_name} />
                  </span>
                  <span
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-foreground/10"
                    aria-hidden
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(num(r.net_revenue_usd) / Math.max(1, num(top.query.data?.[0]?.net_revenue_usd))) * 100}%`,
                        background:
                          i === 0
                            ? "var(--brand-accent)"
                            : "var(--chart-neutral-bar)",
                      }}
                    />
                  </span>
                  <span className="w-16 text-right tabular-nums">
                    {currency(r.net_revenue_usd)}
                  </span>
                  <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
                    {percent(r.share_of_net_revenue, 0)}
                  </span>
                </li>
              ))}
            </ol>
          </ChartCard>
        </div>
      </Section>

      <Section title="Health">
        <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <ChartCard
            name="Account health"
            insight={<Figures items={healthI.figures} />}
            note={snapshot(health)}
            query={health.query}
            {...own("health_mix", "health", "Account health", health)}
          >
            <StatusBar
              rows={health.query.data ?? []}
              params={cardParams("health_accounts", health.f)}
              note={snapshot(health)}
            />
          </ChartCard>
          <ChartCard
            name="Revenue at risk by rep"
            insight={<Figures items={repI.figures} />}
            note={snapshot(byRep)}
            query={byRep.query}
            {...own(
              "revenue_at_risk_by_rep",
              "risk_by_rep",
              "Revenue at risk by rep",
              byRep,
            )}
          >
            <BarBreakdown
              rows={byRep.query.data ?? []}
              category="rep_name"
              value="revenue_at_risk_usd"
              format={(v) => currency(v)}
              highlight={(r) => r.owner_id === repI.highlight?.owner_id}
              horizontal
              aspectRatio="2 / 1"
              ariaLabel="Revenue at risk by rep"
              onSelect={(r) => cross("owner_id", r.owner_id)}
              details={(r) => [
                { label: "Accounts at risk", value: count(r.accounts) },
              ]}
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="Payment operations">
        <div className="grid gap-4 [&>*]:min-w-0">
          <ChartCard
            name="Failure rate by corridor"
            insight={<Figures items={corridorI.figures} />}
            note={`Failed share of all payments per month, ${periodOf(corridors.f).inline}. ${focus.length ? `${focus.join(", ")} in orange; ` : ""}hover for the others.`}
            query={corridors.query}
            {...own(
              "failure_rate_by_corridor",
              "corridors",
              "Failure rate by corridor",
              corridors,
            )}
          >
            <TrendLine
              rows={[...months.values()]}
              series={series}
              format={(v) => percent(v)}
              ariaLabel="Failure rate by corridor and month"
              onSelect={(c) => cross("corridor", c)}
            />
          </ChartCard>
          <ChartCard
            name="Corridor and rail failures"
            skeleton="table"
            insight={<Figures items={railI.figures} />}
            note={`Failure rate for each corridor on each payment rail, ${periodOf(rails.f).inline}.`}
            query={rails.query}
            {...own(
              "corridor_rail_failures",
              "rails",
              "Corridor and rail failures",
              rails,
            )}
          >
            <RateMatrix
              rows={rails.query.data ?? []}
              rowKey="corridor"
              colKey="rail"
              caption="Failure rate by corridor and rail"
              selected={rails.f.corridor}
              onSelectRow={(c) => cross("corridor", c)}
            />
          </ChartCard>
          <ChartCard
            name="Disputes and returns"
            insight={<Figures items={disputeI.figures} />}
            note={`Disputes and returns opened each month, ${periodOf(disputes.f).inline}`}
            query={disputes.query}
            {...own(
              "dispute_rate_by_month",
              "disputes",
              "Disputes and returns",
              disputes,
            )}
          >
            <BarBreakdown
              rows={disputes.query.data ?? []}
              category="month"
              categoryLabel={(v) => month(v)}
              series={[
                { key: "disputes", label: "Disputes", color: "var(--chart-1)" },
                { key: "returns", label: "Returns", color: "var(--chart-2)" },
              ]}
              format={(v) => count(v)}
              ariaLabel="Disputes and returns by month"
              aspectRatio="16 / 5"
              details={(r) => [
                {
                  color: "var(--chart-2)",
                  label: "Returns",
                  value: count(r.returns),
                },
                {
                  color: "var(--chart-1)",
                  label: "Disputes",
                  value: count(r.disputes),
                },
                {
                  label: "Share of succeeded payments",
                  value: percent(r.dispute_return_rate, 2),
                },
              ]}
            />
            <ul
              className="mt-3 flex gap-4 text-xs text-ink-secondary"
              aria-label="Legend"
            >
              <li className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: "var(--chart-1)" }}
                />
                Disputes
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: "var(--chart-2)" }}
                />
                Returns
              </li>
            </ul>
          </ChartCard>
        </div>
      </Section>
    </>
  );
}

import { useState } from "react";
import type { CardSlug } from "@/api/cards.generated";
import type { Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard, Figures } from "@/charts/ChartCard";
import { CohortCellAccounts, CohortHistory } from "@/charts/CohortAccounts";
import { CohortHeatmap } from "@/charts/CohortHeatmap";
import { KpiTile } from "@/charts/KpiTile";
import { Waterfall } from "@/charts/Waterfall";
import { CardFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { cap, num } from "@/insights/common";
import {
  activationFigures,
  bridgeFigures,
  cohortFigures,
  firstYearFigures,
  trendFigures,
} from "@/insights/figures";
import { calendarWindow } from "@/lib/cohort";
import { AS_OF } from "@/lib/period";
import { bps, count, currency, days, month, percent } from "@/lib/format";
import {
  cardParams,
  ignoredFilters,
  periodOf,
  useChartCard,
  useCrossFilter,
  useFilters,
} from "@/state/filters";

const COMPONENTS = [
  { key: "platform_fee", label: "Platform fee", color: "var(--chart-1)" },
  { key: "usage_fee", label: "Usage fee", color: "var(--chart-2)" },
  { key: "fx_margin", label: "FX margin", color: "var(--chart-3)" },
  { key: "true_up", label: "Min-commit true-up", color: "var(--chart-4)" },
] as const;
const BRIDGE_LABEL: Record<string, string> = {
  start: "Start",
  new: "New",
  reactivation: "Reactivated",
  expansion: "Expansion",
  contraction: "Contraction",
  churn: "Churn",
  end: "End",
};
const monthTotal = (r: Row) =>
  COMPONENTS.reduce((a, c) => a + num(r[c.key]), 0);

function cohortDetails(r: Row) {
  const m = num(r.months_since_live);
  const quarter = String(r.cohort_quarter);
  return {
    title: `${quarter} · month ${m}`,
    total: `${percent(r.logo_retention, 0)} kept`,
    note: `${calendarWindow(quarter, m)}${m === 0 ? " (go-live month, partial)" : ""}`,
    rows: [
      { label: "Accounts that went live", value: count(r.cohort_accounts) },
      { label: `Still active in month ${m}`, value: count(r.active_accounts) },
      { label: `Revenue in month ${m}`, value: currency(r.net_revenue_usd) },
      {
        label: m === 0 ? "Revenue to date" : `Revenue, months 0–${m}`,
        value: currency(r.revenue_to_date_usd),
      },
      ...(m > 1 && r.nrr !== null
        ? [{ label: "Net revenue retention vs month 1", value: percent(r.nrr) }]
        : []),
    ],
  };
}

export function RevenuePage() {
  const [f] = useFilters();
  const cross = useCrossFilter();
  const p = (slug: CardSlug) => cardParams(slug, f);
  const periodLabel = periodOf(f).label;
  const periodText = periodOf(f).inline;

  const byMonth = useChartCard("revenue_by_month", "monthly");
  const bridge = useChartCard("revenue_bridge_period", "bridge");
  const cohorts = useChartCard("cohort_retention_grid", "cohorts");
  /** The square, or the whole cohort, whose accounts are listed. */
  const [cell, setCell] = useState<Row | null>(null);
  const [cohort, setCohort] = useState<string | null>(null);
  const churn = useChartCard("churn_by_activation_speed", "activation");
  const activation = useChartCard("activation_days", "activation_days");
  const firstYear = useChartCard("revenue_first_12m_by_source", "first_year");

  const bridgePeriod =
    bridge.f.period === "all" ? "Last 12 months" : periodOf(bridge.f).label;
  // The latest month's true-up is billed in the month after it, so that month reads low.
  const reachesLatest = (periodOf(byMonth.f).to ?? AS_OF) >= AS_OF;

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

  // Net revenue by month: pivot (month, component), remembering the month before.
  const months = new Map<string, Row>();
  for (const r of byMonth.query.data ?? []) {
    const m = String(r.month);
    const row = months.get(m) ?? { month: m };
    row[String(r.component)] = num(r.amount_usd);
    months.set(m, row);
  }
  const monthRows: Row[] = [...months.values()];
  monthRows.forEach(
    (r, i) => (r.__prev = i > 0 ? monthTotal(monthRows[i - 1]) : null),
  );

  const trendI = trendFigures(
    monthRows.map((r) => ({ month: r.month, total: monthTotal(r) })),
  );
  const bridgeI = bridgeFigures(bridge.query.data ?? [], BRIDGE_LABEL);
  const cohortI = cohortFigures(cohorts.query.data ?? []);
  const churnI = activationFigures(churn.query.data ?? []);
  const yearI = firstYearFigures(firstYear.query.data ?? []);

  return (
    <>
      <FilterBar show={["segment", "lead_source"]} />

      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <KpiTile
          slug="net_revenue"
          params={p("net_revenue")}
          label="Net revenue"
          column="net_revenue_usd"
          format={(v) => currency(v)}
          note={`${periodLabel} · whole months`}
        />
        <KpiTile
          slug="total_payment_volume"
          params={p("total_payment_volume")}
          label="Payment volume"
          column="total_payment_volume_usd"
          format={(v) => currency(v)}
          note={periodLabel}
        />
        <KpiTile
          slug="take_rate"
          params={p("take_rate")}
          label="Take rate"
          column="take_rate"
          format={(v) => bps(v)}
          note={`Net revenue / payment volume, both over whole months, ${periodText}`}
        />
        <KpiTile
          slug="platform_mrr"
          params={p("platform_mrr")}
          label="Platform MRR"
          column="platform_mrr_usd"
          format={(v) => currency(v)}
          note={`Month of ${month(p("platform_mrr").date_to ?? "2026-10-31")}`}
        />
        <KpiTile
          slug="nrr"
          params={p("nrr")}
          label="Net revenue retention"
          column="nrr"
          format={(v) => percent(v)}
          note={`${month(p("nrr").date_to ?? "2026-10-31")} vs a year earlier`}
        />
        <KpiTile
          slug="grr"
          params={p("grr")}
          label="Gross revenue retention"
          column="grr"
          format={(v) => percent(v)}
          note="Expansion capped per account"
        />
      </section>

      <section className="mt-4">
        <ChartCard
          name="Monthly net revenue"
          insight={<Figures items={trendI.figures} />}
          note={`Net revenue per month, by component, ${periodOf(byMonth.f).inline} · whole months.${reachesLatest ? " October's minimum-commit true-up is billed in November, so the latest month reads low." : ""}`}
          query={byMonth.query}
          {...own(
            "revenue_by_month",
            "monthly",
            "Monthly net revenue",
            byMonth,
          )}
        >
          <BarBreakdown
            rows={monthRows}
            category="month"
            categoryLabel={(v) => month(v)}
            series={COMPONENTS.map((c) => ({
              key: c.key,
              label: c.label,
              color: c.color,
            }))}
            format={(v) => currency(v)}
            ariaLabel="Net revenue by month and component"
            aspectRatio="16 / 5"
            details={(r) => {
              const t = monthTotal(r);
              const prev =
                r.__prev === null || r.__prev === undefined
                  ? null
                  : num(r.__prev);
              return [
                ...[...COMPONENTS]
                  .reverse()
                  .filter((c) => num(r[c.key]) !== 0)
                  .map((c) => ({
                    color: c.color,
                    label: c.label,
                    value: `${currency(r[c.key])} · ${percent(num(r[c.key]) / t, 0)}`,
                  })),
                ...(prev
                  ? [
                      {
                        label: "vs month before",
                        value: `${t >= prev ? "+" : ""}${percent(t / prev - 1)}`,
                      },
                    ]
                  : []),
              ];
            }}
          />
          <ul
            className="mt-3 flex flex-wrap gap-4 text-xs text-ink-secondary"
            aria-label="Legend"
          >
            {COMPONENTS.map((c) => (
              <li key={c.key} className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: c.color }}
                />
                {c.label}
              </li>
            ))}
          </ul>
        </ChartCard>
      </section>

      <section className="mt-4">
        <ChartCard
          name="Cohort retention"
          skeleton="table"
          insight={<Figures items={cohortI.figures} />}
          note="Share of each go-live quarter's accounts still active, by months since go-live. Hover a square for accounts and revenue; choose it to list its accounts, or choose a quarter to see each account month by month."
          query={cohorts.query}
          {...own(
            "cohort_retention_grid",
            "cohorts",
            "Cohort retention",
            cohorts,
          )}
        >
          <CohortHeatmap
            rows={cohorts.query.data ?? []}
            cohort="cohort_quarter"
            period="months_since_live"
            value="logo_retention"
            format={(v) => percent(v, 0)}
            highlight={
              cohortI.highlight
                ? String(cohortI.highlight.cohort_quarter)
                : undefined
            }
            periodLabel={(m) => `M${m}`}
            caption="Logo retention by go-live quarter and months since go-live"
            details={cohortDetails}
            onSelect={setCell}
            onSelectCohort={setCohort}
          />
        </ChartCard>
      </section>

      <section className="mt-4">
        <ChartCard
          name="Revenue bridge"
          insight={<Figures items={bridgeI.figures} />}
          note={`How monthly net revenue moved, ${bridgePeriod.toLowerCase()}: the month before the period, the moves during it, and its last month${bridge.f.period === "all" ? " (the bridge needs a date range: showing the last 12 months)" : ""} · whole months`}
          query={bridge.query}
          {...own("revenue_bridge_period", "bridge", "Revenue bridge", bridge)}
        >
          <Waterfall
            rows={bridge.query.data ?? []}
            step="step"
            value="amount_usd"
            label={(s) => BRIDGE_LABEL[s] ?? cap(s)}
            totals={["start", "end"]}
            format={(v) => currency(v)}
            ariaLabel="Revenue bridge: start, new, expansion, contraction, churn, end"
          />
        </ChartCard>
      </section>

      {cell && (
        <CohortCellAccounts
          cell={cell}
          params={cardParams("cohort_accounts", cohorts.f)}
          onClose={() => setCell(null)}
        />
      )}
      {cohort && (
        <CohortHistory
          cohort={cohort}
          params={cardParams("cohort_accounts", cohorts.f)}
          onClose={() => setCohort(null)}
        />
      )}

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard
          name="Churn by activation speed"
          insight={<Figures items={churnI.figures} />}
          note={`Accounts live in the data window; slow = more than 45 days from won to first payment. Median activation: ${activation.query.data?.[0]?.activation_days != null ? days(activation.query.data[0].activation_days) : "–"} for deals won ${periodOf(activation.f).inline}`}
          query={churn.query}
          {...own(
            "churn_by_activation_speed",
            "activation",
            "Churn by activation speed",
            churn,
          )}
        >
          <BarBreakdown
            rows={churn.query.data ?? []}
            category="activation_speed"
            categoryLabel={(v) =>
              v === "slow"
                ? "Slow starters (> 45 days)"
                : "Fast starters (≤ 45 days)"
            }
            value="churn_rate"
            format={(v) => percent(v)}
            highlight={(r) =>
              r.activation_speed === churnI.highlight?.activation_speed
            }
            ariaLabel="Churn rate by activation speed"
            details={(r) => [
              { label: "Accounts", value: count(r.accounts) },
              { label: "Churned", value: count(r.churned_accounts) },
            ]}
          />
        </ChartCard>
        <ChartCard
          name="First-year revenue by lead source"
          insight={<Figures items={yearI.figures} />}
          note="Median net revenue per account in its first 12 months from go-live (accounts with a full first year)"
          query={firstYear.query}
          {...own(
            "revenue_first_12m_by_source",
            "first_year",
            "First-year revenue by lead source",
            firstYear,
          )}
        >
          <BarBreakdown
            rows={firstYear.query.data ?? []}
            category="lead_source"
            categoryLabel={cap}
            value="median_net_revenue_first_12m_usd"
            format={(v) => currency(v)}
            highlight={(r) => r.lead_source === yearI.highlight?.lead_source}
            ariaLabel="First-year net revenue per account by lead source"
            onSelect={(r) => cross("lead_source", r.lead_source)}
            details={(r) => [
              {
                label: "Accounts with a full first year",
                value: count(r.accounts),
              },
            ]}
          />
        </ChartCard>
      </section>
    </>
  );
}

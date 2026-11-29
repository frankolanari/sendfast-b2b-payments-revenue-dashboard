import { useState } from "react";
import type { CardSlug } from "@/api/cards.generated";
import { useCard, type Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard } from "@/charts/ChartCard";
import { CompositionBar } from "@/charts/CompositionBar";
import { CoverageBar } from "@/charts/CoverageBar";
import { CumulativeChart } from "@/charts/CumulativeChart";
import { DataTable } from "@/charts/DataTable";
import { ForecastChart } from "@/charts/ForecastChart";
import { GoalCard } from "@/charts/GoalCard";
import { StatTile } from "@/charts/StatTile";
import { AccountLink } from "@/components/AccountLink";
import { ChartFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { Section } from "@/components/Section";
import { cap, num, plural } from "@/insights/common";
import { coverageGoal, forecastGoal, wonGoal } from "@/insights/goals";
import {
  compositionHeadline,
  coverageHeadline,
  stageHeadline,
  trendHeadline,
} from "@/insights/overview";
import { changeFinding } from "@/insights/sales";
import { count, currency, day, days, percent } from "@/lib/format";
import { span } from "@/lib/period";
import {
  cardParams,
  chartFilters,
  periodOf,
  useFilters,
  type Filters,
  type FilterKey,
} from "@/state/filters";

const WHO: FilterKey[] = ["segment", "lead_source", "owner_id"];

const narrowed = (f: Filters) => Boolean(f.segment || f.lead_source);

/** The days a ratio rests on, and how many closed deals. */
function basisNote(row: Row): string {
  if (!row.first_day) return "No data in this period";
  const days = span(
    String(row.first_day).slice(0, 10),
    String(row.last_day).slice(0, 10),
  );
  return `${days} · ${plural(num(row.closed_deals), "closed deal")}`;
}

/** One card's rows under one chart's filter. */
function useChartCard(slug: CardSlug, chart: string) {
  const [f] = useFilters();
  const own = chartFilters(f, chart);
  return { query: useCard(slug, cardParams(slug, own)), f: own };
}

type Attention = "past_due" | "moved" | "reps";

function NeedsAttention() {
  const deals = useChartCard("attention_deals", "attention");
  const reps = useChartCard("reps_below_target", "attention");
  const [open, setOpen] = useState<Attention>("past_due");
  const of = (reason: string) =>
    (deals.query.data ?? []).filter((r) => r.reason === reason);
  const first = (reason: string) => of(reason)[0];
  const below = reps.query.data ?? [];
  const lines: { key: Attention; label: string; figure: string }[] = [
    {
      key: "past_due",
      label: "Deals past their close date",
      figure: first("past_due")
        ? `${count(first("past_due")!.reason_deals)} · ${currency(first("past_due")!.reason_usd)}`
        : "None",
    },
    {
      key: "moved",
      label: "Close date moved twice or more",
      figure: first("moved")
        ? `${count(first("moved")!.reason_deals)} · ${currency(first("moved")!.reason_usd)}`
        : "None",
    },
    {
      key: "reps",
      label: "Reps forecast below target",
      figure: below[0]
        ? `${count(below[0].reps_below)} of ${count(below[0].reps_with_target)}`
        : "None",
    },
  ];
  const account = {
    key: "account_name",
    label: "Account",
    render: (r: Row) => <AccountLink id={r.account_id} name={r.account_name} />,
  };
  const past = first("past_due");
  return (
    <ChartCard
      name="Needs attention"
      insight={
        past
          ? `${plural(num(past.reason_deals), "open deal")} past the close date, worth ${currency(past.reason_usd)}`
          : "No open deal is past its close date"
      }
      note="Pick a line to see what is behind it. Past-due deals count whatever the period; the rest follow it. Rep targets ignore segment and lead source."
      query={deals.query}
      isEmpty={false}
      filter={
        <ChartFilter chart="attention" name="Needs attention" show={WHO} />
      }
    >
      <ul className="flex flex-col gap-1">
        {lines.map((l) => (
          <li key={l.key}>
            <button
              type="button"
              aria-pressed={open === l.key}
              onClick={() => setOpen(l.key)}
              className="flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:bg-foreground/5 aria-pressed:border-brand-accent aria-pressed:bg-foreground/10"
            >
              <span>{l.label}</span>
              <span className="font-medium">{l.figure}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        {open === "reps" ? (
          below.length > 0 && (
            <DataTable
              caption="Reps forecast below target"
              rows={below}
              columns={[
                { key: "rep_name", label: "Rep" },
                {
                  key: "forecast_usd",
                  label: "Forecast",
                  render: (r) => currency(r.forecast_usd),
                },
                {
                  key: "target_usd",
                  label: "Target",
                  render: (r) => currency(r.target_usd),
                },
                {
                  key: "short_usd",
                  label: "Short by",
                  render: (r) => currency(r.short_usd),
                },
              ]}
            />
          )
        ) : of(open).length > 0 ? (
          <DataTable
            caption={lines.find((l) => l.key === open)!.label}
            rows={of(open)}
            columns={[
              account,
              { key: "rep_name", label: "Rep" },
              {
                key: "close_date",
                label: "Close date",
                render: (r) => day(r.close_date),
              },
              { key: "close_date_moves", label: "Moves" },
              {
                key: "amount_usd",
                label: "Amount",
                render: (r) => currency(r.amount_usd),
              },
            ]}
          />
        ) : null}
      </div>
    </ChartCard>
  );
}

const stageNote = (row: Row | undefined, when: string) =>
  `Open deals due ${when}, by stage in order.${num(row?.past_due_deals) ? ` Not included: ${plural(num(row!.past_due_deals), "past-due deal")} worth ${currency(row!.past_due_usd)}.` : ""}`;

export function OverviewPage() {
  const won = useChartCard("sales_headline", "won");
  const forecast = useChartCard("sales_headline", "forecast");
  const coverage = useChartCard("sales_headline", "coverage");
  const winRate = useChartCard("sales_ratios", "win_rate");
  const cycle = useChartCard("sales_ratios", "cycle");
  const size = useChartCard("sales_ratios", "deal_size");
  const record = useChartCard("forecast_track_record", "forecast");
  const trend = useChartCard("bookings_trend", "trend");
  const byMonth = useChartCard("forecast_by_month", "trend");
  const composition = useChartCard("forecast_composition", "composition");
  const gap = useChartCard("sales_headline", "coverage_detail");
  const stages = useChartCard("pipeline_by_stage", "stages");
  const [view, setView] = useState<"cumulative" | "month">("cumulative");
  const top = useChartCard("top_deals", "top_deals");

  const filter = (chart: string, name: string, basis = false) => (
    <ChartFilter chart={chart} name={name} show={WHO} basis={basis} />
  );
  const period = (f: Filters) => periodOf(f);
  const partial = (f: Filters) => (period(f).partial ? " · part week" : "");
  const viewSwitch = (
    <div
      className="inline-flex rounded-lg bg-foreground/5 p-0.5"
      role="group"
      aria-label="Show"
    >
      {(
        [
          ["cumulative", "Cumulative"],
          ["month", "By month"],
        ] as const
      ).map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          onClick={() => setView(key)}
          className={`rounded-md px-3 py-1 text-sm ${view === key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <FilterBar show={WHO} basis />

      <Section title="Executive overview">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
          <GoalCard
            name="Won against target"
            measures="Deals won, by close date"
            query={won.query}
            filter={filter("won", "Won against target")}
            goal={(r) =>
              wonGoal(
                r,
                `${period(won.f).label}${partial(won.f)}`,
                narrowed(won.f),
              )
            }
          />
          <GoalCard
            name="Forecast against target"
            measures="Won plus weighted pipeline"
            query={forecast.query}
            filter={filter("forecast", "Forecast against target")}
            goal={(r) =>
              forecastGoal(
                r,
                `${period(forecast.f).label}${partial(forecast.f)}`,
                narrowed(forecast.f),
                record.query.data?.[0],
              )
            }
          />
          <GoalCard
            name="Pipeline coverage"
            measures="Open pipeline, not past due"
            query={coverage.query}
            filter={filter("coverage", "Pipeline coverage")}
            goal={(r) => coverageGoal(r, narrowed(coverage.f))}
          />
          <StatTile
            name="Win rate"
            query={winRate.query}
            filter={filter("win_rate", "Win rate", true)}
            value={(r) => percent(r.win_rate, 0)}
            finding={(r) =>
              changeFinding(
                r,
                r.win_rate_change,
                (v) => `${Math.abs(v * 100).toFixed(0)} points`,
              )
            }
            note={basisNote}
          />
          <StatTile
            name="Sales cycle"
            query={cycle.query}
            filter={filter("cycle", "Sales cycle", true)}
            value={(r) => days(r.sales_cycle_days)}
            finding={(r) =>
              changeFinding(r, r.sales_cycle_change_days, (v) =>
                days(Math.abs(v)),
              )
            }
            note={(r) => `Median, won deals · ${basisNote(r)}`}
          />
          <StatTile
            name="Deal size"
            query={size.query}
            filter={filter("deal_size", "Deal size", true)}
            value={(r) => currency(r.deal_size_usd)}
            finding={(r) =>
              changeFinding(r, r.deal_size_change_usd, (v) =>
                currency(Math.abs(v)),
              )
            }
            note={(r) => `Median won deal · ${basisNote(r)}`}
          />
        </div>
      </Section>

      <Section title="Revenue performance over time">
        {view === "cumulative" ? (
          <ChartCard
            name="Cumulative performance"
            insight={trendHeadline(trend.query.data ?? [])}
            note={`Closed-won deal value (bookings, not billed revenue), ${period(trend.f).inline}. The forecast adds open deals, weighted by stage, on the day they are due.`}
            query={trend.query}
            filter={filter("trend", "Cumulative performance")}
            actions={viewSwitch}
          >
            <CumulativeChart rows={trend.query.data ?? []} />
          </ChartCard>
        ) : (
          <ChartCard
            name="Forecast by month"
            insight={trendHeadline(trend.query.data ?? [])}
            note={`Won plus open deals weighted by stage, ${period(byMonth.f).inline}. A month's target is a third of its quarter's.`}
            query={byMonth.query}
            filter={filter("trend", "Forecast by month")}
            actions={viewSwitch}
          >
            <ForecastChart rows={byMonth.query.data ?? []} />
          </ChartCard>
        )}
      </Section>

      <Section title="Forecast composition">
        <ChartCard
          name="What makes up the forecast"
          insight={compositionHeadline(composition.query.data ?? [])}
          note={`Closed won, then open deals due ${period(composition.f).inline} weighted by stage. Commit and Best case aren't shown: the CRM data has no forecast category.`}
          query={composition.query}
          isEmpty={
            composition.query.data !== undefined &&
            !num(composition.query.data[0]?.forecast_usd)
          }
          filter={filter("composition", "What makes up the forecast")}
        >
          <CompositionBar rows={composition.query.data ?? []} />
        </ChartCard>
      </Section>

      <Section title="Pipeline health">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <ChartCard
            name="Coverage of what is left"
            insight={coverageHeadline(gap.query.data?.[0] ?? {})}
            note={`Open deals due ${period(gap.f).inline} and not past due, against target less won`}
            query={gap.query}
            filter={filter("coverage_detail", "Coverage of what is left")}
          >
            <CoverageBar row={gap.query.data?.[0] ?? {}} />
          </ChartCard>
          <ChartCard
            name="Pipeline by sales stage"
            insight={stageHeadline(stages.query.data?.[0])}
            note={stageNote(stages.query.data?.[0], period(stages.f).inline)}
            query={stages.query}
            isEmpty={
              stages.query.data !== undefined &&
              !num(stages.query.data[0]?.all_deals)
            }
            filter={filter("stages", "Pipeline by sales stage")}
          >
            <BarBreakdown
              rows={stages.query.data ?? []}
              category="stage"
              categoryLabel={cap}
              shortLabel={(v) => `${cap(v).slice(0, 4)}.`}
              value="open_usd"
              highlight={() => true}
              // Green is open, projected money everywhere on this page; blue is money won.
              highlightColor="var(--status-good)"
              format={(v) => currency(v)}
              ariaLabel="Open pipeline value by sales stage, in stage order"
              aspectRatio="16 / 10"
              details={(r) => [
                { label: "Open value", value: currency(r.open_usd) },
                { label: "Deals", value: count(r.deals) },
                { label: "Weighted value", value: currency(r.weighted_usd) },
              ]}
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="Deals to act on">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <ChartCard
            name="Top deals closing"
            insight={
              top.query.data?.length
                ? `The ${top.query.data.length === 1 ? "largest" : `${top.query.data.length} largest`} total ${currency(top.query.data[0]!.listed_usd)}`
                : "No open deal is due in this period"
            }
            note={`Open deals due ${period(top.f).inline}, not past their close date`}
            query={top.query}
            filter={filter("top_deals", "Top deals closing")}
          >
            <DataTable
              caption="Top deals closing"
              rows={top.query.data ?? []}
              columns={[
                {
                  key: "account_name",
                  label: "Account",
                  render: (r) => (
                    <AccountLink id={r.account_id} name={r.account_name} />
                  ),
                },
                { key: "rep_name", label: "Rep" },
                { key: "stage", label: "Stage", render: (r) => cap(r.stage) },
                {
                  key: "close_date",
                  label: "Closes",
                  render: (r) => day(r.close_date),
                },
                {
                  key: "amount_usd",
                  label: "Amount",
                  render: (r) => currency(r.amount_usd),
                },
              ]}
            />
          </ChartCard>
          <NeedsAttention />
        </div>
      </Section>
    </>
  );
}

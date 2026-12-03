import { useState } from "react";
import type { Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard } from "@/charts/ChartCard";
import { CompositionBar } from "@/charts/CompositionBar";
import { CoverageBar } from "@/charts/CoverageBar";
import { CumulativeChart } from "@/charts/CumulativeChart";
import { ForecastChart } from "@/charts/ForecastChart";
import { ForecastDeals } from "@/charts/ForecastDeals";
import { ForecastRecord } from "@/charts/ForecastRecord";
import { QuarterForecast } from "@/charts/QuarterForecast";
import { QuarterDeals, QuarterRateDeals } from "@/charts/QuarterLists";
import { RateDeals } from "@/charts/RateDeals";
import { StageChances } from "@/charts/StageChances";
import { GoalCard } from "@/charts/GoalCard";
import { StatTile } from "@/charts/StatTile";
import { ChartFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { Section } from "@/components/Section";
import { cap, num, plural } from "@/insights/common";
import { coverageGoal, forecastGoal, wonGoal } from "@/insights/goals";
import {
  compositionHeadline,
  coverageHeadline,
  coverageNote,
  stageBars,
  stageHeadline,
  stageNote,
  trendHeadline,
} from "@/insights/overview";
import { methodFinding, quarterHeadline } from "@/insights/quarter";
import { changeFinding, trackRecordFinding } from "@/insights/sales";
import { count, currency, days, percent } from "@/lib/format";
import { span } from "@/lib/period";
import {
  cardParams,
  periodOf,
  useChartCard,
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
  const accuracy = useChartCard("forecast_track_record", "accuracy");
  const stages = useChartCard("pipeline_by_stage", "stages");
  const quarter = useChartCard("quarter_forecast", "quarter");
  /** The quarter-end forecast's part, or stage rate, whose deals are listed. */
  const [quarterPart, setQuarterPart] = useState<string | null>(null);
  const [quarterRate, setQuarterRate] = useState<string | null>(null);
  const quarterRow = (key: string | null) =>
    quarter.query.data?.find((r) => r.part === key);
  const [view, setView] = useState<"cumulative" | "month">("cumulative");
  /** The part of the forecast whose deals are listed. */
  const [part, setPart] = useState<string | null>(null);
  const partRow = composition.query.data?.find(
    (r) => part === "all" || r.part === part,
  );
  /** The stage whose chance of winning is being counted out. */
  const [rate, setRate] = useState<string | null>(null);
  const rateRow = composition.query.data?.find((r) => r.part === rate);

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
      <FilterBar show={WHO} />

      <Section title="Forecast summary">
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
            name="Weighted forecast against target"
            measures="Won plus weighted pipeline"
            query={forecast.query}
            filter={filter("forecast", "Weighted forecast against target")}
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
            measures="On-time open pipeline"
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

      <Section title="Quarter-end forecast">
        <ChartCard
          name="Quarter-end forecast"
          skeleton="table"
          insight={quarterHeadline(quarter.query.data ?? [])}
          note="What this quarter is expected to close by its last day, as of today. Unlike the weighted forecast, each open deal counts at its chance of winning within the quarter, and wins from deals not yet in the pipeline are expected. The period doesn't change this; the filters do."
          query={quarter.query}
          filter={filter("quarter", "Quarter-end forecast")}
        >
          <QuarterForecast
            rows={quarter.query.data ?? []}
            everRates={composition.query.data ?? []}
            onRate={setQuarterRate}
            onPart={setQuarterPart}
          />
        </ChartCard>
      </Section>

      {quarterRow(quarterPart) && (
        <QuarterDeals
          row={quarterRow(quarterPart)!}
          params={cardParams("quarter_forecast_deals", quarter.f)}
          onClose={() => setQuarterPart(null)}
        />
      )}
      {quarterRow(quarterRate) && (
        <QuarterRateDeals
          row={quarterRow(quarterRate)!}
          onClose={() => setQuarterRate(null)}
        />
      )}

      <Section title="Revenue performance over time">
        {view === "cumulative" ? (
          <ChartCard
            name="Cumulative performance"
            insight={trendHeadline(trend.query.data ?? [])}
            note={`Closed-won deal value (bookings, not billed revenue), ${period(trend.f).inline}. The weighted forecast adds open deals, weighted by stage, on the day they are due.`}
            query={trend.query}
            filter={filter("trend", "Cumulative performance")}
            actions={viewSwitch}
          >
            <CumulativeChart rows={trend.query.data ?? []} />
          </ChartCard>
        ) : (
          <ChartCard
            name="Weighted forecast by month"
            insight={trendHeadline(trend.query.data ?? [])}
            note={`Won plus open deals weighted by stage, ${period(byMonth.f).inline}. A month's target is a third of its quarter's.`}
            query={byMonth.query}
            filter={filter("trend", "Weighted forecast by month")}
            actions={viewSwitch}
          >
            <ForecastChart rows={byMonth.query.data ?? []} />
          </ChartCard>
        )}
      </Section>

      <Section title="Forecast composition">
        <ChartCard
          name="What makes up the weighted forecast"
          skeleton="table"
          insight={compositionHeadline(composition.query.data ?? [])}
          note={`Deals with a close date in the period (${period(composition.f).inline}): those won, and those still open and on time. Choose a part to list its deals. Commit and Best case aren't shown: the CRM data has no forecast category.`}
          query={composition.query}
          isEmpty={
            composition.query.data !== undefined &&
            !num(composition.query.data[0]?.forecast_usd)
          }
          filter={filter("composition", "What makes up the weighted forecast")}
        >
          <div className="flex flex-col gap-6">
            <StageChances
              rows={composition.query.data ?? []}
              onSelect={setRate}
            />
            <CompositionBar
              rows={composition.query.data ?? []}
              onSelect={setPart}
            />
          </div>
        </ChartCard>
        <ChartCard
          name="Forecast accuracy"
          skeleton="table"
          insight={
            methodFinding(accuracy.query.data?.[0]) ??
            trackRecordFinding(accuracy.query.data?.[0])
          }
          note="Accuracy = (1 − |forecast − actual| ÷ actual) × 100. Below 0% means the forecast was more than double the actual. Both forecasts are as made on each quarter's first day, from what was known then: the quarter-end forecast learns only from the quarters before. The first quarter has none to learn from. Completed quarters only; the period doesn't change this."
          query={accuracy.query}
          filter={filter("accuracy", "Forecast accuracy")}
        >
          <ForecastRecord rows={accuracy.query.data ?? []} />
        </ChartCard>
      </Section>

      {part && partRow && (
        <ForecastDeals
          part={part}
          row={partRow}
          params={cardParams("composition_deals", composition.f)}
          periodText={period(composition.f).inline}
          onClose={() => setPart(null)}
        />
      )}

      {rateRow && <RateDeals row={rateRow} onClose={() => setRate(null)} />}

      <Section title="Pipeline health">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <ChartCard
            name="Coverage of what is left"
            insight={coverageHeadline(gap.query.data?.[0] ?? {})}
            note={coverageNote(gap.query.data?.[0] ?? {}, period(gap.f).inline)}
            query={gap.query}
            filter={filter("coverage_detail", "Coverage of what is left")}
          >
            <CoverageBar row={gap.query.data?.[0] ?? {}} />
          </ChartCard>
          <ChartCard
            name="Pipeline by sales stage"
            insight={stageHeadline(stages.query.data?.[0])}
            note={stageNote(period(stages.f).inline)}
            query={stages.query}
            isEmpty={
              stages.query.data !== undefined &&
              !num(stages.query.data[0]?.total_open_deals)
            }
            filter={filter("stages", "Pipeline by sales stage")}
          >
            <BarBreakdown
              rows={stageBars(stages.query.data ?? [])}
              category="stage"
              categoryLabel={(v) =>
                v === "past_due" ? "Past close date" : cap(v)
              }
              shortLabel={(v) =>
                v === "past_due" ? "Past date" : `${cap(v).slice(0, 4)}.`
              }
              alert={(r) => r.stage === "past_due"}
              value="open_usd"
              highlight={() => true}
              // Green is open, projected money everywhere on this page; blue is money won.
              highlightColor="var(--status-good)"
              format={(v) => currency(v)}
              ariaLabel="Open pipeline value by sales stage, in stage order, then past close date"
              aspectRatio="16 / 10"
              details={(r) => [
                { label: "Open value", value: currency(r.open_usd) },
                { label: "Deals", value: count(r.deals) },
                {
                  label: "Weighted value",
                  value:
                    r.stage === "past_due"
                      ? "not forecast"
                      : currency(r.weighted_usd),
                },
              ]}
            />
          </ChartCard>
        </div>
      </Section>
    </>
  );
}

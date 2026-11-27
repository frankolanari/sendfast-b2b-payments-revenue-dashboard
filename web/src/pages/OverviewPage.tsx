import { useState } from "react";
import type { CardSlug } from "@/api/cards.generated";
import { useCard, type Row } from "@/api/useCard";
import { ChartCard } from "@/charts/ChartCard";
import { DataTable } from "@/charts/DataTable";
import { ForecastChart } from "@/charts/ForecastChart";
import { StatTile } from "@/charts/StatTile";
import { TargetGauge } from "@/charts/TargetGauge";
import { AccountLink } from "@/components/AccountLink";
import { ChartFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { cap, num, plural } from "@/insights/common";
import {
  attainmentFinding,
  changeFinding,
  coverageFinding,
  multiple,
  trackRecordFinding,
} from "@/insights/sales";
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

export function OverviewPage() {
  const won = useChartCard("sales_headline", "won");
  const forecast = useChartCard("sales_headline", "forecast");
  const coverage = useChartCard("sales_headline", "coverage");
  const winRate = useChartCard("sales_ratios", "win_rate");
  const cycle = useChartCard("sales_ratios", "cycle");
  const size = useChartCard("sales_ratios", "deal_size");
  const record = useChartCard("forecast_track_record", "forecast");
  const monthRecord = useChartCard("forecast_track_record", "forecast_month");
  const byMonth = useChartCard("forecast_by_month", "forecast_month");
  const top = useChartCard("top_deals", "top_deals");

  const filter = (chart: string, name: string, basis = false) => (
    <ChartFilter chart={chart} name={name} show={WHO} basis={basis} />
  );
  const period = (f: Filters) => periodOf(f);
  const partial = (f: Filters) => (period(f).partial ? " · part week" : "");

  return (
    <>
      <FilterBar show={WHO} basis />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <StatTile
          name="Won against target"
          query={won.query}
          filter={filter("won", "Won against target")}
          visual={(r) =>
            r.attainment != null && (
              <TargetGauge
                value={num(r.attainment) * 100}
                full={100}
                suffix="%"
                caption="of target"
                ariaLabel={`Won: ${percent(r.attainment, 0)} of target`}
              />
            )
          }
          value={(r) => (
            <>
              {currency(r.won_usd)}
              {r.target_usd != null && (
                <span className="text-xl text-muted-foreground">
                  {" "}
                  of {currency(r.target_usd)}
                </span>
              )}
            </>
          )}
          finding={(r) =>
            // The gauge shows the share, so the finding says what it leaves to do.
            r.attainment != null && !r.is_target_met
              ? `${currency(r.remaining_usd)} left to win`
              : attainmentFinding(r, narrowed(won.f))
          }
          note={(r) =>
            `${plural(num(r.won_deals), "deal")} won, ${period(won.f).inline}${partial(won.f)}`
          }
        />
        <StatTile
          name="Forecast against target"
          query={forecast.query}
          filter={filter("forecast", "Forecast against target")}
          visual={(r) =>
            r.forecast_attainment != null && (
              <TargetGauge
                value={num(r.forecast_attainment) * 100}
                full={100}
                suffix="%"
                caption="of target"
                color="var(--chart-2)"
                ariaLabel={`Forecast: ${percent(r.forecast_attainment, 0)} of target`}
              />
            )
          }
          value={(r) => (
            <>
              {currency(r.forecast_usd)}
              {r.target_usd != null && (
                <span className="text-xl text-muted-foreground">
                  {" "}
                  of {currency(r.target_usd)}
                </span>
              )}
            </>
          )}
          finding={(r) =>
            r.target_usd == null
              ? attainmentFinding(r, narrowed(forecast.f))
              : `${currency(Math.abs(num(r.forecast_gap_usd)))} ${num(r.forecast_gap_usd) < 0 ? "short of" : "above"} target${num(r.weighted_usd) ? " if the pipeline lands as weighted" : ", with nothing left in the pipeline"}`
          }
          note={() => trackRecordFinding(record.query.data?.[0])}
        />
        <StatTile
          name="Pipeline coverage"
          query={coverage.query}
          filter={filter("coverage", "Pipeline coverage")}
          visual={(r) =>
            !r.is_target_met &&
            r.coverage != null && (
              <TargetGauge
                value={num(r.coverage)}
                // Four times what is left fills the arc; more than that is simply full.
                full={4}
                decimals={1}
                suffix="×"
                caption="what is left"
                ariaLabel={`Pipeline coverage: ${multiple(r.coverage)} what is left to win`}
              />
            )
          }
          value={(r) =>
            r.is_target_met ? "Met" : `${currency(r.open_usd)} open`
          }
          finding={coverageFinding}
          note={(r) => {
            if (r.is_target_met) return "Nothing left to cover";
            return r.coverage != null
              ? `Open and not past due, against ${currency(r.remaining_usd)} left to win. The arc is full at 4×.`
              : "Open and not past due";
          }}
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

      <div className="mt-4">
        <ChartCard
          name="Forecast by month"
          insight={trackRecordFinding(monthRecord.query.data?.[0])}
          note={`Won plus open deals weighted by their stage's chance of winning, ${period(byMonth.f).inline}. A month's target is a third of its quarter's.`}
          query={byMonth.query}
          filter={filter("forecast_month", "Forecast by month")}
        >
          <ForecastChart rows={byMonth.query.data ?? []} />
        </ChartCard>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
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
    </>
  );
}

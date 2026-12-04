import { type CardSlug } from "@/api/cards.generated";
import { useCard, type Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard, Figures } from "@/charts/ChartCard";
import { DataTable } from "@/charts/DataTable";
import { buildOutcomeFlow, ENDS, GATES, isolateFlow } from "@/charts/flows";
import { Funnel } from "@/charts/Funnel";
import { KpiTile } from "@/charts/KpiTile";
import { Sankey } from "@/charts/Sankey";
import { SalesVelocityCard } from "@/charts/SalesVelocityCard";
import { SourceDeals, StageDeals } from "@/charts/StageDeals";
import { STAGE_SERIES } from "@/charts/stages";
import { Waterfall } from "@/charts/Waterfall";
import { AccountLink } from "@/components/AccountLink";
import { CardFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { GroupBy } from "@/components/GroupBy";
import { Section } from "@/components/Section";
import { cap, MIN_SAMPLE, num } from "@/insights/common";
import { openPipelineNote } from "@/insights/overview";
import {
  ageingFigures,
  byMonthFigures,
  closeMonthFigures,
  flowFigures,
  funnelFigures,
  movementFigures,
  slippageFigures,
  stageDaysFigures,
} from "@/insights/figures";
import { count, currency, days, month, percent, toNumber } from "@/lib/format";
import { quarterName } from "@/lib/period";
import { type StageView } from "@/lib/funnelDeals";
import { DIMENSIONS, groupRows } from "@/lib/groups";
import { useState } from "react";
import {
  cardParams,
  ignoredFilters,
  periodOf,
  useChartCard,
  useFilters,
} from "@/state/filters";

type OutcomeKey = (typeof ENDS)[number]["key"];

const SOURCES = ["inbound", "outbound", "paid", "partner", "unknown"] as const;
const SOURCE_COLOR: Record<string, string> = {
  inbound: "var(--chart-1)",
  outbound: "var(--chart-2)",
  paid: "var(--chart-3)",
  partner: "var(--chart-4)",
  unknown: "var(--chart-5)",
};
const MOVEMENT_LABEL: Record<string, string> = {
  start: "Start",
  created: "Created",
  moved_in: "Moved in",
  increased: "Increased",
  decreased: "Decreased",
  moved_out: "Moved out",
  lost: "Lost",
  won: "Won",
  end: "End",
};

function Legend({
  items,
}: {
  items: readonly { label: string; color: string }[];
}) {
  return (
    <ul
      className="mt-3 flex flex-wrap gap-4 text-xs text-ink-secondary"
      aria-label="Legend"
    >
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: i.color }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function PipelinePage() {
  const [f, set] = useFilters();
  /** The funnel step whose records are listed, and the list it opens on. */
  const [drill, setDrill] = useState<{ rank: number; view: StageView } | null>(
    null,
  );
  const [endKey, setEndKey] = useState<OutcomeKey | undefined>();
  const [listing, setListing] = useState(false);
  const p = (slug: CardSlug) => cardParams(slug, f);
  const skip = (...slugs: CardSlug[]) => ignoredFilters(slugs, f);
  const periodLabel = periodOf(f).label;
  const periodText = periodOf(f).inline;

  const funnel = useChartCard("lead_funnel", "funnel");
  const movement = useChartCard("pipeline_movement", "movement");
  const slippage = useChartCard("slippage_by_quarter", "slippage");
  const closing = useChartCard("stage_by_close_month", "close_month");
  const ageing = useChartCard("pipeline_ageing", "ageing");
  const outcomes = useChartCard("deal_outcomes", "source");
  const byMonth = useChartCard("pipeline_by_month", "created");
  const stageDays = useChartCard("days_in_stage", "stage_days");
  const deals = useChartCard("deals_list", "deals");
  // Win rate per group is on deals closed in the chart's period (the velocity query, no day basis).
  const winRates = useCard(
    "sales_velocity",
    cardParams("sales_velocity", { ...outcomes.f, basis: "period" }),
  );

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

  // Pipeline by month: pivot (month, source) rows into one row per month, keeping deal counts.
  const months = new Map<string, Row>();
  for (const r of byMonth.query.data ?? []) {
    const m = String(r.month);
    const row = months.get(m) ?? { month: m };
    row[String(r.lead_source)] = num(r.pipeline_created_usd);
    row[`${r.lead_source}__n`] = num(r.opportunities);
    months.set(m, row);
  }
  const monthRows = [...months.values()];

  // Open pipeline by close month: one row per month, a column per stage.
  const closeMonths = new Map<string, Row>();
  for (const r of closing.query.data ?? []) {
    const m = String(r.month);
    const row = closeMonths.get(m) ?? { month: m };
    row[String(r.stage)] = num(r.open_usd);
    row[`${r.stage}__n`] = num(r.deals);
    closeMonths.set(m, row);
  }
  const closeRows = [...closeMonths.values()];

  // Ageing: one row per age bucket, split into on schedule and past close date, with reps.
  const ageBuckets = new Map<string, Row>();
  const ageReps = new Map<string, Row[]>();
  for (const r of ageing.query.data ?? []) {
    const key = String(r.age_bucket);
    const row: Row = ageBuckets.get(key) ?? { age_bucket: key };
    for (const k of ["open_usd", "past_due_usd", "deals", "past_due_deals"])
      row[k] = num(row[k]) + num(r[k]);
    row.on_time_usd = num(row.open_usd) - num(row.past_due_usd);
    ageBuckets.set(key, row);
    ageReps.set(key, [...(ageReps.get(key) ?? []), r]);
  }
  const ageRows = [...ageBuckets.values()];

  const funnelI = funnelFigures(funnel.query.data ?? []);
  const slipI = slippageFigures(slippage.query.data ?? []);
  const stageI = stageDaysFigures(stageDays.query.data ?? []);
  const movementQuarter = cardParams(
    "pipeline_movement",
    movement.f,
  ).quarter_start!;
  const leads = num(funnel.query.data?.[0]?.reached);
  const noDeal = leads - num(funnel.query.data?.[1]?.reached);

  const outcomeBy = f.outcome_by ?? "lead_source";
  const outcomeGroups = groupRows(outcomes.query.data ?? [], outcomeBy);
  // What is picked on the source chart: a group (kept in the URL), an outcome, or both.
  const picked = outcomeGroups.find((r) => r.grp === f.outcome_focus);
  const end = ENDS.find((o) => o.key === endKey);
  const sourceFigures = flowFigures(
    outcomeGroups,
    picked?.grp as string,
    end,
    GATES,
  );
  const pickedName = [picked && String(picked.label), end?.label]
    .filter(Boolean)
    .join(" → ");
  const winRate = (group: unknown) =>
    winRates.data?.find((r) => r.dimension === outcomeBy && r.grp === group);
  const winText = (r: Row | undefined) =>
    r && num(r.closed_deals)
      ? `${percent(r.win_rate, 0)} of ${count(r.closed_deals)}`
      : "–";
  const pickedWin = picked && !end ? winRate(picked.grp) : undefined;
  const flow = isolateFlow(buildOutcomeFlow(outcomeGroups), {
    source: picked && String(picked.label),
    target: end?.label,
  });
  const pickSource = (grp: unknown) =>
    set({ outcome_focus: f.outcome_focus === grp ? undefined : String(grp) });
  // Cards in order of wins, so the best performer comes first.
  const outcomeCards = [...outcomeGroups].sort(
    (a, b) => num(b.won) - num(a.won) || num(b.won_usd) - num(a.won_usd),
  );

  /** Funnel tooltip for step i: 0 = leads, then each stage (rank i). */
  const funnelDetails = (i: number) => {
    const row = (k: number) => funnel.query.data?.[k];
    const here = num(row(i)?.reached);
    const name = (k: number) => (k === 0 ? "leads" : String(row(k)?.stage));
    return [
      ...(i > 0 && leads
        ? [{ label: "Share of leads", value: percent(here / leads) }]
        : []),
      ...(i > 0 && num(row(i - 1)?.reached)
        ? [
            {
              label: `Passed from ${name(i - 1)}`,
              value: percent(here / num(row(i - 1)?.reached)),
            },
          ]
        : []),
      ...(i === 0 && leads ? [{ label: "No deal", value: count(noDeal) }] : []),
      ...(i > 0 && i <= GATES.length
        ? [
            {
              label: "Lost at this stage",
              value: `${count(row(i)?.lost_here)} · ${currency(row(i)?.lost_here_usd)}`,
              color: "var(--chart-negative)",
            },
            {
              label: "Still open here",
              value: `${count(row(i)?.open_here)} · ${currency(row(i)?.open_here_usd)}`,
              color: "var(--chart-neutral-bar)",
            },
          ]
        : []),
      ...(i === GATES.length + 1
        ? [
            {
              label: "Not yet transacting",
              value: `${count(row(i)?.unpaid_here)} · ${currency(row(i)?.unpaid_here_usd)}`,
              color: "var(--chart-neutral-bar)",
            },
          ]
        : []),
      ...(i > 0
        ? [
            {
              label: "Value of these deals",
              value: currency(row(i)?.value_usd),
            },
          ]
        : []),
      // Time spent in the step, for these leads (owner, 2026-12-01).
      ...(toNumber(row(i)?.median_days) !== null
        ? [
            {
              label:
                i === 0
                  ? "Median time to a deal"
                  : i > GATES.length
                    ? "Median time, won to first payment"
                    : "Median time in stage",
              value: `${days(row(i)?.median_days)} · ${count(row(i)?.timed)} ${
                i === 0 ? "leads" : i > GATES.length ? "deals" : "stays"
              }`,
            },
          ]
        : []),
    ];
  };

  return (
    <>
      <FilterBar show={["segment", "lead_source", "owner_id"]} />

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <KpiTile
          slug="pipeline_created"
          params={p("pipeline_created")}
          label="Pipeline created"
          column="pipeline_created_usd"
          format={(v) => currency(v)}
          note={periodLabel}
        />
        <KpiTile
          slug="open_pipeline"
          params={p("open_pipeline")}
          label="Open pipeline"
          column="open_pipeline_usd"
          format={(v) => currency(v)}
          note={openPipelineNote}
          ignores={skip("open_pipeline")}
        />
        <KpiTile
          slug="lead_conversion"
          params={p("lead_conversion")}
          label="Leads to opportunity"
          column="conversion_rate"
          format={(v) => percent(v)}
          note={`Leads created, ${periodText}`}
        />
      </section>

      <Section title="Funnel and leakage">
        <ChartCard
          name="Sales funnel"
          insight={<Figures items={funnelI.figures} />}
          note={`Leads created, ${periodOf(funnel.f).inline}, followed to their deals and, once won, to the account's first payment since (transacting). Hover a step for its time in stage and more.`}
          query={funnel.query}
          isEmpty={!leads}
          {...own("lead_funnel", "funnel", "Sales funnel", funnel)}
        >
          {/* Seven steps need room: on a narrow screen the funnel scrolls sideways, cards under
              their steps. */}
          <div
            className="scroll-cue overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Sales funnel and drop-off by stage"
          >
            <div className="min-w-2xl">
              <Funnel
                rows={funnel.query.data ?? []}
                stage="stage"
                value="reached"
                unit="leads"
                stageLabel={(v) =>
                  v === "lead"
                    ? "Leads"
                    : v === "activated"
                      ? "Transacting"
                      : cap(v)
                }
                ariaLabel="Leads followed to won and on to their first payment: count reaching each step"
                details={funnelDetails}
                onSelect={(rank) => setDrill({ rank, view: "reached" })}
              />
              {/* The cards under the funnel are drop-offs; only the last one, under Transacting, is not. */}
              <div className="mt-5 grid grid-cols-7 items-end gap-px">
                <div className="col-span-6 mx-1 border-b-2 border-brand-accent pb-1.5">
                  <h3 className="font-display text-base">Drop-off by stage</h3>
                  <p className="text-xs text-muted-foreground">
                    Leads with no deal, deals lost at each stage, then won deals
                    whose account hasn't transacted yet. Still open is not lost.
                    Click a card to see who.
                  </p>
                </div>
                <div className="mx-1 border-b-2 border-border pb-1.5 text-center font-display text-base">
                  Transacting
                </div>
              </div>
              <ul
                className="mt-2 grid grid-cols-7 gap-px"
                aria-label="Drop-off by stage"
              >
                {(funnel.query.data ?? []).map((r, i) => {
                  const leak = r.stage === funnelI.highlight?.stage;
                  return (
                    <li key={String(r.stage)} className="mx-1 flex">
                      <button
                        type="button"
                        onClick={() =>
                          setDrill({
                            rank: i,
                            view: i > GATES.length + 1 ? "reached" : "dropped",
                          })
                        }
                        aria-label={`${i === 0 ? "Leads" : i > GATES.length + 1 ? "Transacting" : cap(r.stage)}: ${i > GATES.length + 1 ? "see the deals" : i === GATES.length + 1 ? "won, not yet transacting" : "who dropped off"}`}
                        className={`w-full rounded-lg border px-2 py-2 text-center outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring ${leak ? "border-brand-accent bg-foreground/5" : ""}`}
                      >
                        {i === 0 ? (
                          <>
                            <span className="block font-display text-lg">
                              {count(noDeal)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              no deal
                            </span>
                          </>
                        ) : i <= GATES.length ? (
                          <>
                            <span
                              className={`block font-display text-lg ${leak ? "text-brand-accent" : ""}`}
                            >
                              {currency(r.lost_here_usd)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              lost · {count(r.lost_here)} deals
                            </span>
                            <span className="mt-1 block text-xs text-ink-secondary">
                              {currency(r.open_here_usd)} still open
                            </span>
                          </>
                        ) : i === GATES.length + 1 ? (
                          <>
                            <span className="block font-display text-lg">
                              {currency(r.unpaid_here_usd)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              not yet transacting · {count(r.unpaid_here)} deals
                            </span>
                            <span className="mt-1 block text-xs text-ink-secondary">
                              of {currency(r.value_usd)} won
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="block font-display text-lg">
                              {currency(r.value_usd)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              transacting · {count(r.reached)} deals
                            </span>
                            <span className="mt-1 block text-xs text-ink-secondary">
                              {leads ? percent(num(r.reached) / leads) : "–"} of
                              leads
                            </span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </ChartCard>
      </Section>

      {listing && pickedName && (
        <SourceDeals
          title={pickedName}
          dimension={outcomeBy}
          group={picked?.grp as string | undefined}
          start={endKey ?? "all"}
          params={cardParams("source_deals", outcomes.f)}
          periodText={periodOf(outcomes.f).inline}
          onClose={() => setListing(false)}
        />
      )}
      {drill && (
        <StageDeals
          key={`${drill.rank}:${drill.view}`}
          rank={drill.rank}
          stage={
            drill.rank === 0
              ? "Leads"
              : drill.rank === 6
                ? "Transacting"
                : cap(funnel.query.data?.[drill.rank]?.stage)
          }
          start={drill.view}
          params={cardParams("funnel_deals", funnel.f)}
          periodText={periodOf(funnel.f).inline}
          onClose={() => setDrill(null)}
        />
      )}

      <Section title="Where deals come from">
        <div className="grid gap-4 [&>*]:min-w-0">
          <ChartCard
            name="Source performance"
            insight={
              <Figures
                items={[
                  ...sourceFigures,
                  ...(pickedWin
                    ? [
                        {
                          label: `Win rate, closed ${periodOf(outcomes.f).inline}`,
                          value: winText(pickedWin),
                        },
                      ]
                    : []),
                ]}
              />
            }
            note={`Deals created ${periodOf(outcomes.f).inline}, by ${DIMENSIONS[outcomeBy].label.toLowerCase()}, and where they ended up; won deals then split by whether the account has transacted since. Win rate is won ÷ closed for deals closed in the period. Pick a source, an outcome or a band to isolate it.`}
            query={outcomes.query}
            isEmpty={outcomes.query.data !== undefined && !outcomeGroups.length}
            {...own("deal_outcomes", "source", "Source performance", outcomes)}
            actions={
              <GroupBy
                name="Source performance"
                value={outcomeBy}
                onChange={(d) => {
                  setEndKey(undefined);
                  set({ outcome_by: d, outcome_focus: undefined });
                }}
              />
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted-foreground" aria-hidden>
                Follow an outcome
              </span>
              <div
                role="group"
                aria-label="Follow an outcome"
                className="inline-flex flex-wrap rounded-lg bg-foreground/5 p-0.5"
              >
                {ENDS.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={endKey === o.key}
                    onClick={() =>
                      setEndKey(endKey === o.key ? undefined : o.key)
                    }
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1 ${endKey === o.key ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ background: o.color }}
                      aria-hidden
                    />
                    {o.label}
                  </button>
                ))}
              </div>
              {pickedName && (
                <span className="ml-auto flex items-center gap-3">
                  <span className="text-muted-foreground">{pickedName}</span>
                  <button
                    type="button"
                    onClick={() => setListing(true)}
                    className="rounded-lg bg-primary px-3 py-1.5 text-primary-foreground"
                  >
                    See deals
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEndKey(undefined);
                      set({ outcome_focus: undefined });
                    }}
                    className="text-ink-secondary underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Clear
                  </button>
                </span>
              )}
            </div>
            <Sankey
              key={`${outcomeBy}:${String(picked?.grp)}:${String(endKey)}`}
              nodes={flow.nodes}
              links={flow.links}
              ariaLabel="Deals by group and outcome: won, still open or lost, then won deals by whether the account has transacted since"
              onSelect={(pick) => {
                const grp = outcomeGroups.find((r) => r.label === pick.source)
                  ?.grp as string | undefined;
                const key = ENDS.find((o) => o.label === pick.target)?.key;
                // Picking the same thing again shows everything.
                const same = grp === picked?.grp && key === endKey;
                setEndKey(same ? undefined : key);
                set({ outcome_focus: same ? undefined : grp });
              }}
              aspectRatio={outcomeGroups.length > 6 ? "16 / 10" : "16 / 6"}
            />
            <ul
              className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
              aria-label="Focus on a group"
            >
              {outcomeCards.map((r) => {
                const on = r.grp === picked?.grp;
                const rate = winRate(r.grp);
                return (
                  <li key={String(r.grp)} className="flex">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pickSource(r.grp)}
                      className={`w-full rounded-lg border px-3 py-2 text-left outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring ${
                        on
                          ? "border-brand-accent bg-foreground/10"
                          : "hover:bg-foreground/5"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs text-ink-secondary">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{
                            background:
                              on && r.color === "var(--chart-neutral-bar)"
                                ? "var(--chart-1)"
                                : String(r.color),
                          }}
                        />
                        {String(r.label)}
                      </span>
                      {end ? (
                        <>
                          <span className="mt-1 block text-sm">
                            <span className="font-medium">
                              {count(r[end.count])}
                            </span>
                            <span className="text-muted-foreground">
                              {" "}
                              {end.label.toLowerCase()}
                            </span>
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {currency(r[end.amount])}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="mt-1 block text-sm">
                            <span className="font-medium">{count(r.won)}</span>
                            <span className="text-muted-foreground">
                              {" "}
                              won of {count(r.deals)} created
                            </span>
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {count(r.paying)} transacting since ·{" "}
                            {currency(r.open_usd)} still open
                          </span>
                          <span
                            className={`block text-xs ${num(rate?.closed_deals) < MIN_SAMPLE ? "text-muted-foreground" : "text-ink-secondary"}`}
                          >
                            Win rate {winText(rate)} closed
                          </span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </ChartCard>

          <ChartCard
            name="Pipeline created by month"
            insight={
              <Figures items={byMonthFigures(monthRows, SOURCES).figures} />
            }
            note={`Pipeline created per month, by lead source, ${periodOf(byMonth.f).inline}`}
            query={byMonth.query}
            {...own(
              "pipeline_by_month",
              "created",
              "Pipeline created by month",
              byMonth,
            )}
          >
            <BarBreakdown
              rows={monthRows}
              category="month"
              categoryLabel={(v) => month(v)}
              series={SOURCES.map((s) => ({
                key: s,
                label: cap(s),
                color: SOURCE_COLOR[s],
              }))}
              format={(v) => currency(v)}
              ariaLabel="Pipeline created by month and lead source"
              aspectRatio="16 / 5"
              details={(r) =>
                [...SOURCES]
                  .reverse()
                  .filter((s) => num(r[`${s}__n`]) > 0)
                  .map((s) => ({
                    color: SOURCE_COLOR[s],
                    label: `${cap(s)} · ${count(r[`${s}__n`])}`,
                    value: currency(r[s]),
                  }))
              }
            />
            <Legend
              items={SOURCES.map((s) => ({
                label: cap(s),
                color: SOURCE_COLOR[s],
              }))}
            />
          </ChartCard>

          <SalesVelocityCard />

          <ChartCard
            name="Time in stage"
            insight={<Figures items={stageI.figures} />}
            note={`Median days in each stage, for stages entered ${periodOf(stageDays.f).inline}`}
            query={stageDays.query}
            {...own("days_in_stage", "stage_days", "Time in stage", stageDays)}
          >
            <BarBreakdown
              rows={stageDays.query.data ?? []}
              category="stage"
              categoryLabel={cap}
              value="median_days_in_stage"
              format={(v) => days(Math.round(num(v) * 10) / 10)}
              highlight={(r) => r.stage === stageI.highlight?.stage}
              ariaLabel="Median days in stage"
              aspectRatio="16 / 5"
              details={(r) => [
                {
                  label: "Stage entries measured",
                  value: count(r.stage_entries),
                },
              ]}
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="How the pipeline moved">
        <div className="grid gap-4 [&>*]:min-w-0">
          <ChartCard
            name="Pipeline movement"
            insight={
              <Figures
                items={movementFigures(movement.query.data ?? []).figures}
              />
            }
            note={`Deals due in ${quarterName(movementQuarter)}: from its start to its end, or to Oct 31, 2026`}
            query={movement.query}
            {...own(
              "pipeline_movement",
              "movement",
              "Pipeline movement",
              movement,
            )}
          >
            <Waterfall
              rows={movement.query.data ?? []}
              step="category"
              value="amount_usd"
              label={(s) => MOVEMENT_LABEL[s] ?? cap(s)}
              totals={["start", "end"]}
              format={(v) => currency(v)}
              ariaLabel="Pipeline movement: start, created, moved in, increased, decreased, moved out, lost, won, end"
              note="Pipeline due in the quarter"
              afterLabel="Pipeline after this step"
              countKey="deals"
              countLabel="Deals"
            />
          </ChartCard>
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <ChartCard
              name="Slippage by quarter"
              insight={<Figures items={slipI.figures} />}
              note={`Of deals due in a quarter at its start, the share whose close date later moved past its end. Period: ${periodOf(slippage.f).inline}.`}
              query={slippage.query}
              {...own(
                "slippage_by_quarter",
                "slippage",
                "Slippage by quarter",
                slippage,
              )}
            >
              <BarBreakdown
                rows={slippage.query.data ?? []}
                category="quarter_start"
                categoryLabel={quarterName}
                value="slippage_rate"
                format={(v) => percent(v, 0)}
                highlight={(r) =>
                  r.quarter_start === slipI.highlight?.quarter_start
                }
                ariaLabel="Slippage rate by quarter"
                details={(r) => [
                  {
                    label: "Slipped",
                    value: `${count(r.slipped_deals)} of ${count(r.due_deals)} due`,
                  },
                  { label: "Value slipped", value: currency(r.slipped_usd) },
                  ...(r.is_complete === false
                    ? [{ label: "Quarter", value: "still running" }]
                    : []),
                ]}
              />
            </ChartCard>
            <ChartCard
              name="Open pipeline by close month"
              insight={
                <Figures
                  items={closeMonthFigures(closing.query.data ?? []).figures}
                />
              }
              note="On-time open pipeline as of Oct 31, 2026, by the month it is due and its stage. Deals past their close date are in Pipeline ageing."
              query={closing.query}
              {...own(
                "stage_by_close_month",
                "close_month",
                "Open pipeline by close month",
                closing,
              )}
            >
              <BarBreakdown
                rows={closeRows}
                category="month"
                categoryLabel={(v) => month(v)}
                series={STAGE_SERIES}
                format={(v) => currency(v)}
                ariaLabel="Open pipeline by close month and stage"
                details={(r) =>
                  [...STAGE_SERIES]
                    .reverse()
                    .filter((s) => num(r[`${s.key}__n`]) > 0)
                    .map((s) => ({
                      color: s.color,
                      label: `${s.label} · ${count(r[`${s.key}__n`])}`,
                      value: currency(r[s.key]),
                    }))
                }
              />
              <Legend items={STAGE_SERIES} />
            </ChartCard>
          </div>
          <ChartCard
            name="Pipeline ageing"
            insight={<Figures items={ageingFigures(ageRows).figures} />}
            note="Open pipeline as of Oct 31, 2026, by how long ago each deal was created"
            query={ageing.query}
            {...own("pipeline_ageing", "ageing", "Pipeline ageing", ageing)}
          >
            <BarBreakdown
              rows={ageRows}
              category="age_bucket"
              series={[
                {
                  key: "on_time_usd",
                  label: "On schedule",
                  color: "var(--chart-neutral-bar)",
                },
                {
                  key: "past_due_usd",
                  label: "Past close date",
                  color: "var(--chart-negative)",
                },
              ]}
              format={(v) => currency(v)}
              ariaLabel="Open pipeline by age, on schedule and past close date"
              aspectRatio="16 / 5"
              details={(r) => [
                { label: "Open deals", value: count(r.deals) },
                {
                  label: "Past close date",
                  value: `${count(r.past_due_deals)} · ${currency(r.past_due_usd)}`,
                  color: "var(--chart-negative)",
                },
                ...(ageReps.get(String(r.age_bucket)) ?? [])
                  .slice(0, 3)
                  .map((x) => ({
                    label: `${String(x.rep_name)} · ${count(x.deals)}`,
                    value: currency(x.open_usd),
                  })),
              ]}
            />
            <Legend
              items={[
                { label: "On schedule", color: "var(--chart-neutral-bar)" },
                { label: "Past close date", color: "var(--chart-negative)" },
              ]}
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="Deal list">
        <ChartCard
          name="Deals"
          skeleton="table"
          insight={
            <Figures
              items={[
                (deals.query.data?.length ?? 0) >= 100
                  ? { label: "Shown", value: "the 100 largest" }
                  : {
                      label: "Shown",
                      value: count(deals.query.data?.length ?? 0),
                    },
              ]}
            />
          }
          note={`The deals behind the charts: created ${periodOf(deals.f).inline}, matching the filters, largest first. Open an account for its full story.`}
          query={deals.query}
          {...own("deals_list", "deals", "Deals", deals)}
        >
          <DataTable
            rows={deals.query.data ?? []}
            rowKey="opportunity_id"
            caption="Deals matching the filters"
            columns={[
              {
                key: "account_name",
                label: "Account",
                render: (r) => (
                  <AccountLink id={r.account_id} name={r.account_name} />
                ),
              },
              { key: "rep_name", label: "Rep" },
              { key: "segment" },
              { key: "lead_source" },
              { key: "stage" },
              { key: "amount_usd" },
              { key: "created_date" },
              { key: "close_date" },
              { key: "is_past_due", label: "Past due" },
            ]}
          />
        </ChartCard>
      </Section>
    </>
  );
}

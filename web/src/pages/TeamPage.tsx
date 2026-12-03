import { useState } from "react";
import type { Row } from "@/api/useCard";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard, Figures } from "@/charts/ChartCard";
import { RepScorecard } from "@/charts/RepScorecard";
import { RepBook } from "@/charts/RepBook";
import { CardFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { Section } from "@/components/Section";
import { repPipelineFigures, repsBelowFigures } from "@/insights/figures";
import { count, currency, percent } from "@/lib/format";
import { span } from "@/lib/period";
import {
  CURRENT_QUARTER,
  ignoredFilters,
  periodOf,
  useChartCard,
  useCrossFilter,
  type FilterKey,
} from "@/state/filters";

const WHO: FilterKey[] = ["segment", "lead_source", "owner_id"];

export function TeamPage() {
  const cross = useCrossFilter();
  const score = useChartCard("rep_scorecard", "scorecard");
  const below = useChartCard("reps_below_target", "scorecard");
  const basis = useChartCard("sales_ratios", "scorecard");
  const reps = useChartCard("open_pipeline_by_rep", "rep_pipeline");
  /** The rep whose accounts, deals and leads are open. */
  const [rep, setRep] = useState<Row | null>(null);

  /** The days win rate, cycle and velocity rest on, as the query reports them. */
  const rested = (row: Record<string, unknown> | undefined) =>
    row?.first_day
      ? span(
          String(row.first_day).slice(0, 10),
          String(row.last_day).slice(0, 10),
        )
      : "in the period";
  const repI = repPipelineFigures(reps.query.data ?? []);
  return (
    <>
      <FilterBar show={WHO} />

      <Section title="Reps">
        <ChartCard
          name="Rep scorecard"
          skeleton="table"
          insight={
            <Figures items={repsBelowFigures(below.query.data ?? []).figures} />
          }
          note={`Target, won, weighted forecast and pipeline created: ${periodOf(score.f).inline}. Win rate, sales cycle and won per day rest on deals closed ${rested(basis.query.data?.[0])}. Past-due and clean open deals are as of Oct 31, 2026; clean means an amount, a lead source and a close date not yet past.`}
          query={score.query}
          ignores={ignoredFilters(["rep_scorecard"], score.f, CURRENT_QUARTER)}
          filter={
            <CardFilter
              slugs={["rep_scorecard"]}
              chart="scorecard"
              name="Rep scorecard"
              basis
            />
          }
        >
          <RepScorecard rows={score.query.data ?? []} onSelect={setRep} />
        </ChartCard>
      </Section>

      <Section title="Pipeline by rep">
        <div className="grid gap-4 [&>*]:min-w-0">
          <ChartCard
            name="Open pipeline by rep"
            insight={<Figures items={repI.figures} />}
            note={`Open pipeline as of Oct 31, 2026${repI.highlight ? "; highlighted: the largest past-due share" : ""}`}
            query={reps.query}
            ignores={ignoredFilters(
              ["open_pipeline_by_rep"],
              reps.f,
              CURRENT_QUARTER,
            )}
            filter={
              <CardFilter
                slugs={["open_pipeline_by_rep"]}
                chart="rep_pipeline"
                name="Open pipeline by rep"
              />
            }
          >
            <BarBreakdown
              rows={reps.query.data ?? []}
              category="rep_name"
              value="open_pipeline_usd"
              format={(v) => currency(v)}
              highlight={(r) => r.owner_id === repI.highlight?.owner_id}
              horizontal
              aspectRatio="16 / 6"
              ariaLabel="Open pipeline by rep"
              onSelect={(r) => cross("owner_id", r.owner_id)}
              details={(r) => [
                { label: "Open deals", value: count(r.deals) },
                {
                  label: "Past close date",
                  value: `${count(r.past_due_deals)} · ${currency(r.past_due_pipeline_usd)}`,
                },
                { label: "Past-due share", value: percent(r.past_due_share) },
              ]}
            />
          </ChartCard>
        </div>
      </Section>

      {rep && <RepBook rep={rep} onClose={() => setRep(null)} />}
    </>
  );
}

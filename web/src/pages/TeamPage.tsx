import { useQuery } from "@tanstack/react-query";
import { targetsEditable } from "@/api/client";
import { BarBreakdown } from "@/charts/BarBreakdown";
import { ChartCard, Figures } from "@/charts/ChartCard";
import { RepScorecard } from "@/charts/RepScorecard";
import { TargetSettings } from "@/charts/TargetSettings";
import { VelocityTable } from "@/charts/VelocityTable";
import { CardFilter } from "@/components/ChartFilter";
import { FilterBar } from "@/components/FilterBar";
import { GroupBy } from "@/components/GroupBy";
import { Section } from "@/components/Section";
import {
  repPipelineFigures,
  repsBelowFigures,
  velocityFigures,
} from "@/insights/figures";
import { count, currency, percent } from "@/lib/format";
import { DIMENSIONS, groupRows } from "@/lib/groups";
import { span } from "@/lib/period";
import {
  cardParams,
  CURRENT_QUARTER,
  ignoredFilters,
  periodOf,
  useChartCard,
  useCrossFilter,
  useFilters,
  type FilterKey,
} from "@/state/filters";

const WHO: FilterKey[] = ["segment", "lead_source", "owner_id"];

export function TeamPage() {
  const [f, set] = useFilters();
  const cross = useCrossFilter();
  const score = useChartCard("rep_scorecard", "scorecard");
  const below = useChartCard("reps_below_target", "scorecard");
  const basis = useChartCard("sales_ratios", "scorecard");
  const targets = useChartCard("target_settings", "targets");
  const reps = useChartCard("open_pipeline_by_rep", "rep_pipeline");
  const velocity = useChartCard("sales_velocity", "velocity");
  const velocityDays = useChartCard("sales_ratios", "velocity");
  const repList = useChartCard("filter_reps", "velocity");
  const editable = useQuery({
    queryKey: ["targets-editable"],
    queryFn: targetsEditable,
  });

  /** The days win rate, cycle and velocity rest on, as the query reports them. */
  const rested = (row: Record<string, unknown> | undefined) =>
    row?.first_day
      ? span(
          String(row.first_day).slice(0, 10),
          String(row.last_day).slice(0, 10),
        )
      : "in the period";
  const quarter = cardParams("target_settings", targets.f).quarter_start!;
  const quarterName = `Q${Math.floor((Number(quarter.slice(5, 7)) - 1) / 3) + 1} ${quarter.slice(0, 4)}`;

  const repI = repPipelineFigures(reps.query.data ?? []);
  const velocityBy = f.velocity_by ?? "segment";
  const velocityTotal = velocity.query.data?.find((r) => r.dimension === "all");
  const velocityGroups = groupRows(velocity.query.data ?? [], velocityBy);
  const velocityI = velocityFigures(
    velocityTotal,
    velocityGroups,
    DIMENSIONS[velocityBy].label.toLowerCase(),
  );
  /** Filter the page by a velocity row, where a page filter exists for that grouping. */
  const crossGroup = (key: unknown) => {
    if (velocityBy === "segment" && key !== "unknown") cross("segment", key);
    if (velocityBy === "lead_source") cross("lead_source", key);
    const rep =
      velocityBy === "rep" &&
      repList.query.data?.find((r) => r.rep_name === key);
    if (rep) cross("owner_id", rep.rep_id);
  };

  return (
    <>
      <FilterBar show={WHO} />

      <Section title="Reps">
        <ChartCard
          name="Rep scorecard"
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
          <RepScorecard
            rows={score.query.data ?? []}
            onSelect={(r) => cross("owner_id", r.rep_id)}
          />
        </ChartCard>
      </Section>

      <Section title="Targets">
        <ChartCard
          name="Set targets"
          insight={
            <Figures items={[{ label: "Quarter", value: quarterName }]} />
          }
          note={`A rep's target is the team baseline plus the rep's adjustment. A change holds from this quarter until a later one replaces it.${editable.data ? "" : " Targets can be changed on the local dashboard only."}`}
          query={targets.query}
          ignores={ignoredFilters(
            ["target_settings"],
            targets.f,
            CURRENT_QUARTER,
          )}
          filter={
            <CardFilter
              slugs={["target_settings"]}
              chart="targets"
              name="Set targets"
            />
          }
        >
          <TargetSettings
            rows={targets.query.data ?? []}
            quarter={quarter}
            editable={editable.data === true}
          />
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

          <ChartCard
            name="Sales velocity"
            insight={<Figures items={velocityI.figures} />}
            note={`Open deals today × average won deal × win rate ÷ median sales cycle. The last three come from deals closed ${rested(velocityDays.query.data?.[0])}. Group figures don't add up to the total.`}
            query={velocity.query}
            filter={
              <CardFilter
                slugs={["sales_velocity"]}
                chart="velocity"
                name="Sales velocity"
                basis
              />
            }
            actions={
              <GroupBy
                name="Sales velocity"
                value={velocityBy}
                onChange={(d) => set({ velocity_by: d })}
              />
            }
          >
            <VelocityTable
              total={velocityTotal}
              rows={velocityGroups}
              groupLabel={DIMENSIONS[velocityBy].label}
              highlight={velocityI.highlight?.grp}
              onSelect={
                ["segment", "lead_source", "rep"].includes(velocityBy)
                  ? (r) => crossGroup(r.grp)
                  : undefined
              }
            />
          </ChartCard>
        </div>
      </Section>
    </>
  );
}

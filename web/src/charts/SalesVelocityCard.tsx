import { ChartCard, Figures } from "@/charts/ChartCard";
import { VelocityTable } from "@/charts/VelocityTable";
import { CardFilter } from "@/components/ChartFilter";
import { GroupBy } from "@/components/GroupBy";
import { velocityFigures } from "@/insights/figures";
import { DIMENSIONS, groupRows } from "@/lib/groups";
import { span } from "@/lib/period";
import { useChartCard, useCrossFilter, useFilters } from "@/state/filters";

/**
 * Sales velocity with its grouping and filter. It sits on Pipeline & funnel, after pipeline
 * created by month (owner, 2026-12-02; it was on Team).
 */
export function SalesVelocityCard() {
  const [f, set] = useFilters();
  const cross = useCrossFilter();
  const velocity = useChartCard("sales_velocity", "velocity");
  const velocityDays = useChartCard("sales_ratios", "velocity");
  const repList = useChartCard("filter_reps", "velocity");
  const first = velocityDays.query.data?.[0];
  const rested = first?.first_day
    ? span(
        String(first.first_day).slice(0, 10),
        String(first.last_day).slice(0, 10),
      )
    : "in the period";
  const velocityBy = f.velocity_by ?? "segment";
  const total = velocity.query.data?.find((r) => r.dimension === "all");
  const groups = groupRows(velocity.query.data ?? [], velocityBy);
  const figures = velocityFigures(
    total,
    groups,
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
    <ChartCard
      name="Sales velocity"
      skeleton="table"
      insight={<Figures items={figures.figures} />}
      note={`Open deals today × average won deal × win rate ÷ median sales cycle. The last three come from deals closed ${rested}. Group figures don't add up to the total.`}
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
        total={total}
        rows={groups}
        groupLabel={DIMENSIONS[velocityBy].label}
        highlight={figures.highlight?.grp}
        onSelect={
          ["segment", "lead_source", "rep"].includes(velocityBy)
            ? (r) => crossGroup(r.grp)
            : undefined
        }
      />
    </ChartCard>
  );
}

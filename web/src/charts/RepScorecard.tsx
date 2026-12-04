import type { Row } from "@/api/useCard";
import { Avatar } from "@/components/Avatar";
import { SortHeader, useSort } from "@/components/SortHeader";
import { cap, MIN_SAMPLE, num, plural } from "@/insights/common";
import { count, currency, days, percent, toNumber } from "@/lib/format";

/** Each heading and the column it sorts by. */
const HEADINGS: [string, string][] = [
  ["Team", "team"],
  ["Target", "target_usd"],
  ["Won", "won_usd"],
  ["Attained", "attainment"],
  ["12-month attained", "year_attainment"],
  ["Weighted forecast", "forecast_usd"],
  ["Weighted forecast vs target", "forecast_attainment"],
  ["Pipeline created", "created_usd"],
  ["Win rate", "win_rate"],
  ["Sales cycle", "sales_cycle_days"],
  ["Won per day", "velocity_usd_per_day"],
  ["Past due today", "overdue_usd"],
  ["Clean open deals", "clean_share"],
];

/**
 * One row per rep, with their team as a column (owner, 2026-12-02: no team headings). Every
 * figure is a column of the scorecard query. The table scrolls inside the card with its header
 * and names held in place; a name opens everything the rep owns. A win rate on fewer than
 * MIN_SAMPLE closed deals is dimmed: too few to judge anyone by.
 */
export function RepScorecard({
  rows,
  onSelect,
}: {
  rows: Row[];
  onSelect?: (row: Row) => void;
}) {
  const cell = "whitespace-nowrap px-3 py-3 text-right tabular-nums";
  const { sort, by, sorted } = useSort((k) => k !== "team" && k !== "rep_name");
  return (
    <div
      className="scroll-cue max-h-128 overflow-auto rounded-lg border"
      tabIndex={0}
      role="region"
      aria-label="Rep scorecard table"
    >
      <table className="w-full text-sm">
        <caption className="sr-only">Rep scorecard</caption>
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b">
            <SortHeader
              label="Rep"
              sortKey="rep_name"
              sort={sort}
              onSort={by}
              align="left"
              className="sticky left-0 z-10 bg-card px-4 py-3"
            />
            {HEADINGS.map(([h, key]) => (
              <SortHeader
                key={key}
                label={h}
                sortKey={key}
                sort={sort}
                onSort={by}
                align={key === "team" ? "left" : "right"}
                className="px-3 py-3 text-xs"
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted(rows).map((r) => {
            const few = num(r.closed_deals) < MIN_SAMPLE;
            return (
              <tr
                key={String(r.rep_id)}
                className="border-b border-border/60 hover:bg-foreground/5"
              >
                <th
                  scope="row"
                  className="sticky left-0 whitespace-nowrap bg-card px-4 py-2 text-left font-medium"
                >
                  <span className="flex items-center gap-3">
                    <Avatar id={String(r.rep_id)} name={String(r.rep_name)} />
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(r)}
                        title={`See what ${String(r.rep_name)} owns`}
                        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {String(r.rep_name)}
                      </button>
                    ) : (
                      String(r.rep_name)
                    )}
                  </span>
                </th>
                <td className="whitespace-nowrap px-3 py-3 text-left">
                  {cap(r.team)}
                </td>
                <td className={cell}>{currency(r.target_usd)}</td>
                <td className={cell}>{currency(r.won_usd)}</td>
                <td className={cell}>{percent(r.attainment, 0)}</td>
                <td className={cell}>{percent(r.year_attainment, 0)}</td>
                <td className={cell}>{currency(r.forecast_usd)}</td>
                <td className={cell}>{percent(r.forecast_attainment, 0)}</td>
                <td className={cell}>{currency(r.created_usd)}</td>
                <td
                  className={`${cell} ${few ? "text-muted-foreground" : ""}`}
                  title={few ? `Under ${MIN_SAMPLE} closed deals` : undefined}
                >
                  {percent(r.win_rate, 0)}
                  <span className="block text-xs text-muted-foreground">
                    of {count(r.closed_deals)}
                  </span>
                </td>
                <td className={cell}>
                  {toNumber(r.sales_cycle_days) === null
                    ? "–"
                    : days(r.sales_cycle_days)}
                </td>
                <td className={cell}>{currency(r.velocity_usd_per_day)}</td>
                <td className={cell}>
                  {num(r.overdue_deals) ? (
                    <>
                      {currency(r.overdue_usd)}
                      <span className="block text-xs text-muted-foreground">
                        {plural(num(r.overdue_deals), "deal")}
                      </span>
                    </>
                  ) : (
                    "None"
                  )}
                </td>
                <td className={cell}>
                  {percent(r.clean_share, 0)}
                  <span className="block text-xs text-muted-foreground">
                    of {count(r.open_deals)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

import { useFocused } from "@/components/FocusCard";
import { Fragment } from "react";
import type { Row } from "@/api/useCard";
import { cap, MIN_SAMPLE, num, plural } from "@/insights/common";
import { count, currency, days, percent, toNumber } from "@/lib/format";

const HEADINGS = [
  "Target",
  "Won",
  "Attained",
  "12-month attained",
  "Weighted forecast",
  "Weighted forecast vs target",
  "Pipeline created",
  "Win rate",
  "Sales cycle",
  "Won per day",
  "Past due today",
  "Clean open deals",
];

/**
 * One row per rep, grouped by team. Every figure is a column of the scorecard query. A win rate
 * on fewer than MIN_SAMPLE closed deals is dimmed: too few to judge anyone by.
 */
export function RepScorecard({
  rows,
  onSelect: given,
}: {
  rows: Row[];
  onSelect?: (row: Row) => void;
}) {
  // A click filters only inside the card's focus window, and only that card.
  const onSelect = useFocused() ? given : undefined;
  const teams = [...new Set(rows.map((r) => String(r.team)))];
  const cell = "whitespace-nowrap px-1.5 py-2.5 text-right tabular-nums";
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Rep scorecard table"
    >
      <table className="w-full text-xs">
        <caption className="sr-only">Rep scorecard by team</caption>
        <thead>
          <tr className="border-b">
            <th
              scope="col"
              className="sticky left-0 bg-card px-3 py-2 text-left font-medium text-muted-foreground"
            >
              Rep
            </th>
            {HEADINGS.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-1.5 py-2 text-right align-bottom text-xs font-medium text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <Fragment key={team}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={HEADINGS.length + 1}
                  className="px-3 pb-1 pt-4 text-left font-display text-base"
                >
                  {cap(team)}
                </th>
              </tr>
              {rows
                .filter((r) => String(r.team) === team)
                .map((r) => {
                  const few = num(r.closed_deals) < MIN_SAMPLE;
                  return (
                    <tr
                      key={String(r.rep_id)}
                      className="border-b border-border/60 hover:bg-foreground/5"
                    >
                      <th
                        scope="row"
                        className="sticky left-0 whitespace-nowrap bg-card px-3 py-2.5 text-left font-medium"
                      >
                        {onSelect ? (
                          <button
                            type="button"
                            onClick={() => onSelect(r)}
                            title={`Filter by ${String(r.rep_name)}`}
                            className="underline-offset-4 hover:underline"
                          >
                            {String(r.rep_name)}
                          </button>
                        ) : (
                          String(r.rep_name)
                        )}
                      </th>
                      <td className={cell}>{currency(r.target_usd)}</td>
                      <td className={cell}>{currency(r.won_usd)}</td>
                      <td className={cell}>{percent(r.attainment, 0)}</td>
                      <td className={cell}>{percent(r.year_attainment, 0)}</td>
                      <td className={cell}>{currency(r.forecast_usd)}</td>
                      <td className={cell}>
                        {percent(r.forecast_attainment, 0)}
                      </td>
                      <td className={cell}>{currency(r.created_usd)}</td>
                      <td
                        className={`${cell} ${few ? "text-muted-foreground" : ""}`}
                        title={
                          few ? `Under ${MIN_SAMPLE} closed deals` : undefined
                        }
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
                      <td className={cell}>
                        {currency(r.velocity_usd_per_day)}
                      </td>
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
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

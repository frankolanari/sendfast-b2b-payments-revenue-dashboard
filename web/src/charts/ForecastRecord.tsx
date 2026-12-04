import type { Row } from "@/api/useCard";
import { SortHeader, useSort } from "@/components/SortHeader";
import { num } from "@/insights/common";
import { ranText } from "@/insights/quarter";
import { currency, percent, toNumber } from "@/lib/format";
import { quarterName } from "@/lib/period";

const plain = (v: unknown) =>
  toNumber(v) === null ? "–" : percent(v, 0).replace("-", "−");

/** An accuracy, with which way the forecast missed underneath. */
function Accuracy({ value, ran }: { value: unknown; ran: unknown }) {
  return (
    <>
      <span className="font-semibold">{plain(value)}</span>
      {ranText(ran) && (
        <span className="block text-xs font-normal text-muted-foreground">
          {ranText(ran)}
        </span>
      )}
    </>
  );
}

/**
 * Each completed quarter: both forecasts as made on its first day, what was then won, and how
 * close each came (owner, 2026-12-01: choose the method by its track record).
 */
export function ForecastRecord({ rows }: { rows: Row[] }) {
  const cell = "px-1 py-2 sm:px-3";
  const number = `${cell} text-right tabular-nums align-top`;
  const first = rows[0];
  const { sort, by, sorted } = useSort((k) => k !== "quarter_start");
  // Newest first until a column is chosen.
  const shown = sort.key ? sorted(rows) : [...rows].reverse();
  const h = (label: string, key: string, align: "left" | "right" = "right") => (
    <SortHeader
      label={label}
      sortKey={key}
      sort={sort}
      onSort={by}
      align={align}
      className={cell}
    />
  );
  return (
    <div
      className="scroll-cue overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Past forecasts by quarter"
    >
      <table className="w-full text-xs sm:text-sm">
        <caption className="sr-only">
          Forecast accuracy by quarter, for both forecasts
        </caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            <td className={cell} />
            <td className={cell} />
            <th
              scope="colgroup"
              colSpan={2}
              className={`${cell} border-b text-center font-medium`}
            >
              Weighted forecast
            </th>
            <th
              scope="colgroup"
              colSpan={2}
              className={`${cell} border-b text-center font-medium`}
            >
              Quarter-end forecast
            </th>
          </tr>
          <tr className="border-b text-xs text-muted-foreground">
            {h("Quarter", "quarter_start", "left")}
            {h("Actual won", "won_usd")}
            {h("At start", "forecast_at_start_usd")}
            {h("Accuracy", "accuracy")}
            {h("At start", "quarter_forecast_usd")}
            {h("Accuracy", "quarter_accuracy")}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr
              key={String(r.quarter_start)}
              className="border-b border-border/60"
            >
              <th
                scope="row"
                className={`${cell} whitespace-nowrap text-left align-top font-medium`}
              >
                {quarterName(String(r.quarter_start))}
              </th>
              <td className={number}>{currency(r.won_usd)}</td>
              <td className={number}>{currency(r.forecast_at_start_usd)}</td>
              <td className={number}>
                <Accuracy value={r.accuracy} ran={r.weighted_ran} />
              </td>
              <td className={number}>
                {toNumber(r.quarter_forecast_usd) === null
                  ? "–"
                  : currency(r.quarter_forecast_usd)}
              </td>
              <td className={number}>
                <Accuracy value={r.quarter_accuracy} ran={r.quarter_ran} />
              </td>
            </tr>
          ))}
        </tbody>
        {first && num(first.compared_quarters) > 0 && (
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" colSpan={2} className={`${cell} text-left`}>
                Average, {num(first.compared_quarters)} quarters with both
              </th>
              <td />
              <td className={number}>{plain(first.average_accuracy)}</td>
              <td />
              <td className={number}>
                {plain(first.average_quarter_accuracy)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

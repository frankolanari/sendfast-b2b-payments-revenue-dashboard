import type { Row } from "@/api/useCard";
import { currency, percent, toNumber } from "@/lib/format";
import { quarterName } from "@/lib/period";

const signed = (v: unknown) => {
  const n = toNumber(v);
  if (n === null) return "–";
  return `${n < 0 ? "−" : "+"}${percent(Math.abs(n), 0)}`;
};
const plain = (v: unknown) => percent(v, 0).replace("-", "−");

/** Each completed quarter: the weighted forecast made at its start, what was won, and how close. */
export function ForecastRecord({ rows }: { rows: Row[] }) {
  const cell = "px-1 py-2 sm:px-3";
  const number = `${cell} text-right tabular-nums`;
  const head = `${cell} text-right align-bottom font-medium`;
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Past forecasts by quarter"
    >
      <table className="w-full text-xs sm:text-sm">
        <caption className="sr-only">Forecast accuracy by quarter</caption>
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th
              scope="col"
              className={`${cell} text-left align-bottom font-medium`}
            >
              Quarter
            </th>
            <th scope="col" className={head}>
              Weighted forecast at start
            </th>
            <th scope="col" className={head}>
              Actual won
            </th>
            <th scope="col" className={head}>
              Actual vs forecast
            </th>
            <th scope="col" className={head}>
              Accuracy
            </th>
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr
              key={String(r.quarter_start)}
              className="border-b border-border/60"
            >
              <th
                scope="row"
                className={`${cell} whitespace-nowrap text-left font-medium`}
              >
                {quarterName(String(r.quarter_start))}
              </th>
              <td className={number}>{currency(r.forecast_at_start_usd)}</td>
              <td className={number}>{currency(r.won_usd)}</td>
              <td className={number}>{signed(r.miss_share)}</td>
              <td className={`${number} font-semibold`}>
                {toNumber(r.accuracy) === null ? "–" : plain(r.accuracy)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

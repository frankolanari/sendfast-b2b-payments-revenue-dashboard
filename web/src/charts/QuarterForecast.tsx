import type { ReactNode } from "react";
import type { Row } from "@/api/useCard";
import { num, plural } from "@/insights/common";
import {
  basisText,
  quarterChance,
  quarterNotes,
  quarterPartLabel,
} from "@/insights/quarter";
import { count, currency, percent, toNumber } from "@/lib/format";
import { money } from "./dealColumns";
import { PART_COLOR } from "./stages";

const cell = "px-1 py-2 sm:px-3";
const number = `${cell} text-right tabular-nums`;
const head = `${cell} text-right align-bottom font-medium`;
const wide = "hidden sm:table-cell";
const link =
  "inline-flex min-h-6 items-center gap-2 text-left underline decoration-border underline-offset-4 hover:decoration-foreground";

function Swatch({ part }: { part: string }) {
  return (
    <span
      className="size-3 shrink-0 rounded-sm"
      style={{ background: PART_COLOR[part] }}
      aria-hidden
    />
  );
}

/** One term of the formula: its name over its amount. */
function Term({
  label,
  value,
  part,
  strong = false,
}: {
  label: string;
  value: unknown;
  part?: string;
  strong?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        {part && <Swatch part={part} />}
        {label}
      </span>
      <span
        className={`tabular-nums ${strong ? "font-display text-2xl" : "text-lg font-semibold"}`}
      >
        {money(value)}
      </span>
    </div>
  );
}

/** A term with its sign before it; on a phone each sits on its own line. */
const Then = ({ sign, children }: { sign: string; children: ReactNode }) => (
  <div className="flex items-end gap-3">
    <span className="w-3 pb-1 text-lg text-muted-foreground" aria-hidden>
      {sign}
    </span>
    {children}
  </div>
);

/**
 * The quarter-end forecast with its working (owner, 2026-12-01): the formula with today's
 * figures, then where each stage's chance of winning by quarter end comes from (step 1), then
 * how the forecast adds up part by part (step 2). A rate lists the deals it is measured on, and a
 * part lists the deals it counts.
 */
export function QuarterForecast({
  rows,
  everRates,
  onRate,
  onPart,
}: {
  rows: Row[];
  /** The weighted forecast's chance of winning per stage (ever won), for comparison. */
  everRates: Row[];
  onRate: (stage: string) => void;
  onPart: (part: string) => void;
}) {
  const first = rows[0];
  if (!first) return null;
  const part = (key: string) => rows.find((r) => r.part === key) ?? {};
  const stages = rows.filter(
    (r) => r.part !== "won" && r.part !== "new_business",
  );
  const ever = (stage: unknown) =>
    everRates.find((r) => r.part === stage)?.probability;
  const days = num(first.days_in);
  return (
    <div className="flex flex-col gap-6">
      <div
        className="flex flex-col gap-3 rounded-lg bg-foreground/5 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-4"
        role="group"
        aria-label="The formula, with today's figures"
      >
        <Term label="Quarter-end forecast" value={first.forecast_usd} strong />
        <Then sign="=">
          <Term label="Won so far" value={part("won").value_usd} part="won" />
        </Then>
        <Then sign="+">
          <Term
            label="Σ open deal value × chance of winning by quarter end"
            value={first.pipeline_value_usd}
          />
        </Then>
        <Then sign="+">
          <Term
            label="Expected new business"
            value={part("new_business").value_usd}
            part="new_business"
          />
        </Then>
      </div>

      <div>
        <h3 className="text-sm font-semibold">
          Step 1 · Chance of winning by quarter end
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Deals won with a close date in their quarter ÷ deals open in the stage
          and due, {days} days into each of the{" "}
          {plural(num(first.quarters_used), "quarter")} {basisText(first)}. A
          deal won in a later quarter counts as not won. Choose a rate to see
          its deals.
        </p>
        <div
          className="mt-2 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Chance of winning by quarter end, by stage"
        >
          <table className="w-full text-xs sm:text-sm">
            <caption className="sr-only">
              Chance of winning by quarter end, by stage
            </caption>
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th
                  scope="col"
                  className={`${cell} text-left align-bottom font-medium`}
                >
                  Stage
                </th>
                <th scope="col" className={head}>
                  Open and due
                </th>
                <th scope="col" className={head}>
                  Won by quarter end
                </th>
                <th scope="col" className={head}>
                  Chance by quarter end
                </th>
                <th scope="col" className={`${head} ${wide}`}>
                  Ever won (weighted forecast)
                </th>
              </tr>
            </thead>
            <tbody>
              {stages.map((r) => (
                <tr key={String(r.part)} className="border-b border-border/60">
                  <th scope="row" className={`${cell} text-left font-medium`}>
                    <span className="inline-flex items-center gap-2">
                      <Swatch part={String(r.part)} />
                      {quarterPartLabel(r.part)}
                    </span>
                  </th>
                  <td className={number}>{count(r.rate_due_deals)}</td>
                  <td className={number}>{count(r.rate_won_deals)}</td>
                  <td className={number}>
                    {toNumber(r.rate) === null ? (
                      "–"
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRate(String(r.part))}
                        aria-label={`${percent(r.rate)}: list the ${quarterPartLabel(r.part)} deals behind the chance by quarter end`}
                        className="min-h-6 min-w-12 font-semibold underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {percent(r.rate)}
                      </button>
                    )}
                  </td>
                  <td className={`${number} ${wide} text-muted-foreground`}>
                    {toNumber(ever(r.part)) === null
                      ? "–"
                      : percent(ever(r.part))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Step 2 · Quarter-end forecast</h3>
        <div
          className="mt-2 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="How the quarter-end forecast adds up"
        >
          <table className="w-full text-xs sm:text-sm">
            <caption className="sr-only">
              How the quarter-end forecast adds up. Choose a part to list its
              deals.
            </caption>
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th
                  scope="col"
                  className={`${cell} text-left align-bottom font-medium`}
                >
                  Part
                </th>
                <th scope="col" className={`${head} ${wide}`}>
                  Deals
                </th>
                <th scope="col" className={head}>
                  Deal value
                </th>
                <th scope="col" className={head}>
                  × Chance by quarter end
                </th>
                <th scope="col" className={head}>
                  = Counted
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={String(r.part)}
                  className="border-b border-border/60 hover:bg-foreground/5"
                >
                  <th scope="row" className={`${cell} text-left font-medium`}>
                    <button
                      type="button"
                      className={link}
                      onClick={() => onPart(String(r.part))}
                    >
                      <Swatch part={String(r.part)} />
                      {quarterPartLabel(r.part)}
                    </button>
                    <span className="block font-normal text-muted-foreground sm:hidden">
                      {plural(num(r.deals), "deal")}
                    </span>
                  </th>
                  <td className={`${number} ${wide}`}>{count(r.deals)}</td>
                  <td className={number}>{currency(r.amount_usd)}</td>
                  <td className={number}>{quarterChance(r)}</td>
                  <td className={`${number} font-semibold`}>
                    {money(r.value_usd)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <th scope="row" className={`${cell} text-left`}>
                  Quarter-end forecast
                </th>
                <td className={`${number} ${wide}`} />
                <td className={number} />
                <td />
                <td className={number}>{money(first.forecast_usd)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <ul className="mt-4 flex flex-col gap-1 text-xs text-muted-foreground">
          {quarterNotes(rows).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

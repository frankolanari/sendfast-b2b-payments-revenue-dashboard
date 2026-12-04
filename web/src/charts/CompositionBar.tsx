import { Fragment, useState } from "react";
import type { Row } from "@/api/useCard";
import { cap, num, plural } from "@/insights/common";
import { chanceText, compositionNotes } from "@/insights/overview";
import { SortHeader, useSort } from "@/components/SortHeader";
import { count, currency, percent } from "@/lib/format";
import { PART_COLOR } from "./stages";

export const partLabel = (part: unknown) =>
  part === "won" ? "Closed won" : cap(part);

/** The rate and the deals behind it, each kept whole when a narrow column wraps them. */
const unbroken = (text: string) =>
  text.split(/ (?=\()/).map((piece, i) => (
    <Fragment key={piece}>
      {i > 0 && " "}
      <span className="inline-block">{piece}</span>
    </Fragment>
  ));

/**
 * How the forecast adds up: one bar split into its parts, then the working for each part (deal
 * value × chance of winning = counted), with what the rule leaves out underneath. A part, in the
 * bar or the table, lists its deals.
 */
export function CompositionBar({
  rows,
  onSelect,
}: {
  rows: Row[];
  /** A part's key, or "all" for every deal counted. */
  onSelect: (part: string) => void;
}) {
  const [on, setOn] = useState<string | null>(null);
  const { sort, by, sorted } = useSort((k) => k !== "part");
  const first = rows[0];
  const total = num(first?.forecast_usd);
  const dim = (part: string) => (on && on !== part ? "opacity-40" : "");
  const describe = (r: Row) =>
    `${partLabel(r.part)}: ${currency(r.value_usd)}, ${percent(r.share ?? 0)} of the weighted forecast, ${plural(num(r.deals), "deal")}`;
  const cell = "px-1 py-2 sm:px-3";
  const number = `${cell} text-right tabular-nums`;
  // On a phone the deal count sits under the part's name, so the working fits the screen.
  const wide = "hidden sm:table-cell";
  const link =
    "inline-flex min-h-6 items-center gap-2 text-left underline decoration-border underline-offset-4 hover:decoration-foreground";
  return (
    <div onMouseLeave={() => setOn(null)}>
      <h3 className="mb-2 text-sm font-semibold">Step 2 · Weighted forecast</h3>
      <div
        className="flex h-10 gap-0.5 overflow-hidden rounded-md bg-foreground/10"
        role="group"
        aria-label={`Weighted forecast of ${currency(total)} by part`}
      >
        {rows
          .filter((r) => num(r.value_usd) > 0)
          .map((r) => (
            <button
              key={String(r.part)}
              type="button"
              title={describe(r)}
              aria-label={`${describe(r)}. List the deals`}
              onClick={() => onSelect(String(r.part))}
              onMouseEnter={() => setOn(String(r.part))}
              className={`min-w-6 cursor-pointer transition-opacity ${dim(String(r.part))}`}
              style={{
                flexGrow: num(r.value_usd),
                flexBasis: 0,
                background: PART_COLOR[String(r.part)],
              }}
            />
          ))}
      </div>
      <div
        className="scroll-cue mt-4 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="How the forecast adds up"
      >
        <table className="w-full text-xs sm:text-sm">
          <caption className="sr-only">
            How the forecast adds up. Choose a part to list its deals.
          </caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              {(
                [
                  ["Part", "part", ""],
                  ["Deals", "deals", wide],
                  ["Deal value", "amount_usd", ""],
                  ["× Chance of winning", "probability", ""],
                  ["= Counted in forecast", "value_usd", ""],
                ] as const
              ).map(([label, key, extra]) => (
                <SortHeader
                  key={key}
                  label={label}
                  sortKey={key}
                  sort={sort}
                  onSort={by}
                  align={key === "part" ? "left" : "right"}
                  className={`${cell} ${extra}`}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted(rows).map((r) => (
              <tr
                key={String(r.part)}
                onMouseEnter={() => setOn(String(r.part))}
                className="border-b border-border/60 hover:bg-foreground/5"
              >
                <th scope="row" className={`${cell} text-left font-medium`}>
                  <button
                    type="button"
                    className={link}
                    onClick={() => onSelect(String(r.part))}
                  >
                    <span
                      className="size-3 shrink-0 rounded-sm"
                      style={{ background: PART_COLOR[String(r.part)] }}
                      aria-hidden
                    />
                    {partLabel(r.part)}
                  </button>
                  <span className="block font-normal text-muted-foreground sm:hidden">
                    {plural(num(r.deals), "deal")}
                  </span>
                </th>
                <td className={`${number} ${wide}`}>{count(r.deals)}</td>
                <td className={number}>{currency(r.amount_usd)}</td>
                <td className={`${number} sm:whitespace-nowrap`}>
                  {unbroken(chanceText(r))}
                </td>
                <td className={`${number} font-semibold`}>
                  {currency(r.value_usd)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className={`${cell} text-left`}>
                <button
                  type="button"
                  className={link}
                  onClick={() => onSelect("all")}
                >
                  Weighted forecast
                </button>
              </th>
              <td className={`${number} ${wide}`}>{count(first?.all_deals)}</td>
              <td className={number}>{currency(first?.all_amount_usd)}</td>
              <td />
              <td className={number}>{currency(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="mt-4 flex flex-col gap-1 text-xs text-muted-foreground">
        {compositionNotes(rows).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

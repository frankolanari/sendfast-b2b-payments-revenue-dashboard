import type { Row } from "@/api/useCard";
import { SortHeader, useSort } from "@/components/SortHeader";
import { count, percent, toNumber } from "@/lib/format";
import { partLabel } from "./CompositionBar";
import { PART_COLOR } from "./stages";

/**
 * Step 1 of the weighted forecast: where each stage's chance of winning comes from. A rate lists
 * the closed deals it is counted from.
 */
export function StageChances({
  rows,
  onSelect,
}: {
  /** The composition card's rows; the won part has no rate. */
  rows: Row[];
  onSelect: (stage: string) => void;
}) {
  const { sort, by, sorted } = useSort((k) => k !== "part");
  const stages = sorted(rows.filter((r) => r.part !== "won"));
  const cell = "px-1 py-2 sm:px-3";
  const number = `${cell} text-right tabular-nums`;
  return (
    <div>
      <h3 className="text-sm font-semibold">Step 1 · Chance of winning</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Deals won ÷ deals closed (won + lost), counting those that had reached
        the stage and closed in the 12 months to Oct 31, 2026. A deal counts
        once per stage; open deals are left out. Choose a rate to see its deals.
      </p>
      <div
        className="scroll-cue mt-2 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Chance of winning by stage"
      >
        <table className="w-full text-xs sm:text-sm">
          <caption className="sr-only">Chance of winning by stage</caption>
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              {(
                [
                  ["Stage", "part"],
                  ["Closed", "rate_closed_deals"],
                  ["Won", "rate_won_deals"],
                  ["Lost", "rate_lost_deals"],
                  ["Chance of winning", "probability"],
                ] as const
              ).map(([label, key]) => (
                <SortHeader
                  key={key}
                  label={label}
                  sortKey={key}
                  sort={sort}
                  onSort={by}
                  align={key === "part" ? "left" : "right"}
                  className={cell}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {stages.map((r) => (
              <tr key={String(r.part)} className="border-b border-border/60">
                <th scope="row" className={`${cell} text-left font-medium`}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-3 shrink-0 rounded-sm"
                      style={{ background: PART_COLOR[String(r.part)] }}
                      aria-hidden
                    />
                    {partLabel(r.part)}
                  </span>
                </th>
                <td className={number}>{count(r.rate_closed_deals)}</td>
                <td className={number}>{count(r.rate_won_deals)}</td>
                <td className={number}>{count(r.rate_lost_deals)}</td>
                <td className={number}>
                  {toNumber(r.probability) === null ? (
                    "–"
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelect(String(r.part))}
                      aria-label={`${percent(r.probability)}: list the ${partLabel(r.part)} deals behind it`}
                      className="min-h-6 min-w-12 font-semibold underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      {percent(r.probability)}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

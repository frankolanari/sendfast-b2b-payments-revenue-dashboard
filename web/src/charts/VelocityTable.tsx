import type { ReactNode } from "react";
import type { Row } from "@/api/useCard";
import { useFocused } from "@/components/FocusCard";
import { SortHeader, useSort } from "@/components/SortHeader";
import { MIN_SAMPLE, num } from "@/insights/common";
import { count, currency, days, percent } from "@/lib/format";

/** One term of the overall formula. */
function Term({
  label,
  value,
  sub,
  strong = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-0.5 rounded-lg px-3 py-2 ${strong ? "bg-foreground/10" : "bg-foreground/5"}`}
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={`tabular-nums ${strong ? "font-display text-2xl" : "text-lg font-semibold"}`}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

const Op = ({ children }: { children: string }) => (
  <span className="self-center text-lg text-muted-foreground" aria-hidden>
    {children}
  </span>
);

/**
 * Sales velocity and the four things that drive it: open deals x average won deal x win rate /
 * sales cycle. The whole business comes first, as its own formula (owner, 2026-12-02: "All"
 * must stand out, not sit in the table); the table below compares the groups, sortable by any
 * column, with a bar comparing velocity. Groups with too few closed deals are dimmed, not ranked.
 */
export function VelocityTable({
  total,
  rows,
  groupLabel,
  highlight,
  onSelect: given,
}: {
  total?: Row;
  rows: Row[];
  groupLabel: string;
  highlight?: unknown;
  /** Click a group's name to filter the page by it. */
  onSelect?: (row: Row) => void;
}) {
  // A click filters only inside the card's focus window, and only that card.
  const onSelect = useFocused() ? given : undefined;
  const ranked = (r: Row) => num(r.closed_deals) >= MIN_SAMPLE;
  const { sort, by, sorted } = useSort((k) => k !== "label");
  // Until a column is chosen: ranked groups first, fastest first.
  const ordered = sort.key
    ? sorted(rows)
    : [...rows].sort(
        (a, b) =>
          Number(ranked(b)) - Number(ranked(a)) ||
          num(b.velocity_usd_per_day) - num(a.velocity_usd_per_day),
      );
  const max = Math.max(
    1,
    ...rows.filter(ranked).map((r) => num(r.velocity_usd_per_day)),
  );
  const head = "px-3 py-2";
  const cell = "px-3 py-3 text-right tabular-nums";
  const cycle = (r: Row) =>
    r.cycle_days === null ? "–" : days(Math.round(num(r.cycle_days) * 10) / 10);
  return (
    <div className="flex flex-col gap-4">
      {total && (
        <div
          role="group"
          aria-label="All deals: sales velocity and its drivers"
          className="flex flex-wrap items-stretch gap-2"
        >
          <Term label="Open deals today" value={count(total.open_deals)} />
          <Op>×</Op>
          <Term label="Avg won deal" value={currency(total.avg_won_usd)} />
          <Op>×</Op>
          <Term
            label="Win rate"
            value={percent(total.win_rate)}
            sub={`${count(total.won_deals)} won of ${count(total.closed_deals)} closed`}
          />
          <Op>÷</Op>
          <Term label="Median sales cycle" value={cycle(total)} />
          <Op>=</Op>
          <Term
            label="Won revenue per day, all deals"
            value={currency(total.velocity_usd_per_day)}
            strong
          />
        </div>
      )}
      <div className="scroll-cue overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Sales velocity and its drivers by {groupLabel.toLowerCase()}
          </caption>
          <thead>
            <tr className="border-b">
              <SortHeader
                label={groupLabel}
                sortKey="label"
                sort={sort}
                onSort={by}
                align="left"
                className={head}
              />
              <SortHeader
                label="Open deals"
                sortKey="open_deals"
                sort={sort}
                onSort={by}
                className={head}
              />
              <SortHeader
                label="× Avg won deal"
                sortKey="avg_won_usd"
                sort={sort}
                onSort={by}
                className={head}
              />
              <SortHeader
                label="× Win rate"
                sortKey="win_rate"
                sort={sort}
                onSort={by}
                className={head}
              />
              <SortHeader
                label="÷ Median sales cycle"
                sortKey="cycle_days"
                sort={sort}
                onSort={by}
                className={head}
              />
              <SortHeader
                label="= Won revenue per day"
                sortKey="velocity_usd_per_day"
                sort={sort}
                onSort={by}
                className={head}
              />
            </tr>
          </thead>
          <tbody>
            {ordered.map((r) => {
              const small = !ranked(r);
              const share = small ? 0 : num(r.velocity_usd_per_day) / max;
              return (
                <tr
                  key={String(r.grp)}
                  className={`border-b border-border/60 ${small ? "text-muted-foreground" : ""}`}
                >
                  <th scope="row" className="px-3 py-3 text-left font-medium">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(r)}
                        className="underline-offset-4 hover:underline"
                        title={`Filter by ${String(r.label)}`}
                      >
                        {String(r.label)}
                      </button>
                    ) : (
                      String(r.label)
                    )}
                    {small && (
                      <span className="ml-2 text-xs font-normal">
                        too few to rank
                      </span>
                    )}
                  </th>
                  <td className={cell}>{count(r.open_deals)}</td>
                  <td className={cell}>{currency(r.avg_won_usd)}</td>
                  <td
                    className={cell}
                    title={`${count(r.won_deals)} won of ${count(r.closed_deals)} closed`}
                  >
                    {percent(r.win_rate)}
                    <span className="ml-1 text-xs text-muted-foreground">
                      of {count(r.closed_deals)}
                    </span>
                  </td>
                  <td className={cell}>{cycle(r)}</td>
                  <td className={cell}>
                    <span className="flex items-center justify-end gap-3">
                      <span
                        aria-hidden
                        className="hidden h-2 w-28 overflow-hidden rounded-full bg-foreground/10 sm:block"
                      >
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${share * 100}%`,
                            background:
                              r.grp === highlight
                                ? "var(--brand-accent)"
                                : "var(--chart-neutral-bar)",
                          }}
                        />
                      </span>
                      <span className="w-20 font-display text-lg [font-variant-numeric:normal]">
                        {currency(r.velocity_usd_per_day)}
                      </span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

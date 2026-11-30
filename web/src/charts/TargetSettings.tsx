import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { putTarget } from "@/api/client";
import type { Row } from "@/api/useCard";
import { inputClass } from "@/components/Field";
import { cap } from "@/insights/common";
import { currency, day, percent } from "@/lib/format";
import {
  draftFor,
  plannedEdits,
  removals,
  type Draft,
  type TargetEdit,
  type TargetRow,
} from "@/lib/targets";

/** "set from Oct 1, 2026" beside a figure someone changed in the dashboard. */
const since = (quarter: string | null) =>
  quarter ? `set from ${day(quarter.slice(0, 10))}` : null;

function TeamTargets({
  rows,
  quarter,
  editable,
  status,
  onStatus,
}: {
  rows: TargetRow[];
  quarter: string;
  editable: boolean;
  status: string;
  onStatus: (message: string) => void;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => draftFor(rows));
  const [busy, setBusy] = useState(false);
  const team = rows[0];
  const name = cap(team.team);
  const removable = removals(rows, quarter);

  const send = async (edits: TargetEdit[], done: string) => {
    setBusy(true);
    onStatus("Saving…");
    let saved = 0;
    try {
      for (const edit of edits) {
        await putTarget(edit);
        saved += 1;
      }
      onStatus(done);
    } catch (err) {
      const partly = saved
        ? ` (${saved} of ${edits.length} changes were saved)`
        : "";
      onStatus(`${(err as Error).message}${partly}`);
    } finally {
      setBusy(false);
      // Every figure that rests on a target is asked for again.
      await client.invalidateQueries({ queryKey: ["card"] });
    }
  };

  const save = () => {
    const { edits, errors } = plannedEdits(rows, draft, quarter);
    if (errors.length) onStatus(errors.join(" "));
    else if (!edits.length) onStatus("Nothing has changed.");
    else void send(edits, "Saved.");
  };

  const source =
    team.baseline_source === "amount"
      ? "a set amount"
      : `average won ${currency(team.team_average_won_usd)} plus ${percent(team.growth_pct, 0)}`;

  return (
    <fieldset className="min-w-0 rounded-lg border p-4">
      <legend className="px-1 font-display text-base">{name}</legend>
      <p className="text-sm text-ink-secondary">
        Baseline {currency(team.baseline_usd)} per rep · {source}
        {since(team.baseline_set_for_quarter) &&
          ` · ${since(team.baseline_set_for_quarter)}`}
      </p>
      {editable && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">Set the baseline by</span>
            <select
              aria-label={`${name}: set the baseline by`}
              className={inputClass}
              value={draft.mode}
              onChange={(e) => {
                const mode = e.target.value as Draft["mode"];
                const opened = draftFor(rows);
                setDraft({
                  ...draft,
                  mode,
                  value: opened.mode === mode ? opened.value : "",
                });
              }}
            >
              <option value="growth">Growth on average won (%)</option>
              <option value="amount">Amount per rep (USD)</option>
            </select>
          </label>
          <input
            aria-label={`${name}: ${draft.mode === "growth" ? "growth in percent" : "baseline in US dollars"}`}
            inputMode="decimal"
            className={`${inputClass} w-32`}
            value={draft.value}
            onChange={(e) => setDraft({ ...draft, value: e.target.value })}
          />
        </div>
      )}
      <div
        className="mt-3 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={`${name} targets`}
      >
        <table className="w-full text-sm">
          <caption className="sr-only">{name} targets per rep</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th scope="col" className="px-2 py-1.5 text-left font-medium">
                Rep
              </th>
              <th scope="col" className="px-2 py-1.5 text-right font-medium">
                Baseline
              </th>
              <th scope="col" className="px-2 py-1.5 text-right font-medium">
                Adjustment
              </th>
              <th scope="col" className="px-2 py-1.5 text-right font-medium">
                Target
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.rep_id} className="border-b border-border/60">
                <th scope="row" className="px-2 py-1.5 text-left font-medium">
                  {r.rep_name}
                  {since(r.adjustment_set_for_quarter) && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {since(r.adjustment_set_for_quarter)}
                    </span>
                  )}
                </th>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {currency(r.baseline_usd, { compact: false })}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {editable ? (
                    <input
                      aria-label={`${r.rep_name}: adjustment in US dollars`}
                      inputMode="numeric"
                      className={`${inputClass} w-28 text-right`}
                      value={draft.adjustments[r.rep_id] ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          adjustments: {
                            ...draft.adjustments,
                            [r.rep_id]: e.target.value,
                          },
                        })
                      }
                    />
                  ) : (
                    currency(r.adjustment_usd, { compact: false })
                  )}
                </td>
                <td className="px-2 py-1.5 text-right font-medium tabular-nums">
                  {currency(r.target_usd, { compact: false })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editable && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-60"
          >
            Save {name} targets
          </button>
          {removable.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void send(removable, "This quarter's changes were removed.")
              }
              className="text-sm text-ink-secondary underline-offset-4 hover:text-foreground hover:underline"
            >
              Remove this quarter's {name} changes
            </button>
          )}
          <p role="status" className="text-sm text-ink-secondary">
            {status}
          </p>
        </div>
      )}
    </fieldset>
  );
}

/** Team baselines and rep adjustments for one quarter. The database works out the targets. */
export function TargetSettings({
  rows,
  quarter,
  editable,
}: {
  rows: Row[];
  quarter: string;
  editable: boolean;
}) {
  const [messages, setMessages] = useState<Record<string, string>>({});
  const all = rows as unknown as TargetRow[];
  const teams = [...new Set(all.map((r) => r.team))];
  return (
    <div className="grid cursor-auto gap-4 xl:grid-cols-2" data-keep-click>
      {teams.map((team) => {
        const own = all.filter((r) => r.team === team);
        const id = `${quarter}:${team}`;
        // A new key restarts the form whenever the figures in force change.
        const figures = own
          .map((r) => `${r.baseline_usd}/${r.adjustment_usd}`)
          .join(",");
        return (
          <TeamTargets
            key={`${id}:${figures}`}
            rows={own}
            quarter={quarter}
            editable={editable}
            status={messages[id] ?? ""}
            onStatus={(m) => setMessages((all) => ({ ...all, [id]: m }))}
          />
        );
      })}
    </div>
  );
}

/**
 * Setting sales targets (docs/proposals, section 3): what the reader typed, turned into the edits
 * the server takes. No target is worked out here; the database does that.
 */
export interface TargetRow {
  rep_id: string;
  rep_name: string;
  team: string;
  team_average_won_usd: number | null;
  growth_pct: number | null;
  baseline_usd: number;
  baseline_source: "default" | "growth" | "amount";
  baseline_set_for_quarter: string | null;
  adjustment_usd: number;
  is_adjustment_edited: boolean;
  adjustment_set_for_quarter: string | null;
  seeded_target_usd: number | null;
  target_usd: number | null;
}

/** One write: no value at all removes what was set for that quarter. */
export interface TargetEdit {
  scope: "team" | "rep";
  subject_id: string;
  quarter_start: string;
  baseline_usd?: number;
  growth_pct?: number;
  adjustment_usd?: number;
}

export interface Draft {
  mode: "growth" | "amount";
  /** The growth rate in percent, or the baseline amount, as typed. */
  value: string;
  adjustments: Record<string, string>;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** What the form opens with: the settings in force for one team. */
export function draftFor(team: TargetRow[]): Draft {
  const first = team[0];
  const amount = first?.baseline_source === "amount";
  return {
    mode: amount ? "amount" : "growth",
    value: first
      ? String(
          amount
            ? Number(first.baseline_usd)
            : round(Number(first.growth_pct) * 100),
        )
      : "",
    adjustments: Object.fromEntries(
      team.map((r) => [r.rep_id, String(Number(r.adjustment_usd))]),
    ),
  };
}

/** A typed number (commas allowed) within a range, or null. */
function typed(text: string, low: number, high: number): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return n >= low && n <= high ? n : null;
}

/** The edits a draft asks for: only what differs from what is in force. All or nothing. */
export function plannedEdits(
  team: TargetRow[],
  draft: Draft,
  quarter: string,
): { edits: TargetEdit[]; errors: string[] } {
  const edits: TargetEdit[] = [];
  const errors: string[] = [];
  const first = team[0];
  if (!first) return { edits, errors };
  const opened = draftFor(team);
  const key = { scope: "team" as const, subject_id: first.team };
  if (draft.mode === "growth") {
    const pct = typed(draft.value, -90, 500);
    if (pct === null) errors.push("The growth rate must be from -90 to 500.");
    else if (opened.mode !== "growth" || pct !== Number(opened.value))
      edits.push({
        ...key,
        quarter_start: quarter,
        growth_pct: round(pct / 100),
      });
  } else {
    const usd = typed(draft.value, 0, 1e9);
    if (usd === null)
      errors.push("The baseline must be from 0 to 1,000,000,000.");
    else if (opened.mode !== "amount" || usd !== Number(opened.value))
      edits.push({ ...key, quarter_start: quarter, baseline_usd: usd });
  }
  for (const r of team) {
    const usd = typed(draft.adjustments[r.rep_id] ?? "", -1e9, 1e9);
    if (usd === null)
      errors.push(`${r.rep_name}: the adjustment must be a number.`);
    else if (usd !== Number(r.adjustment_usd))
      edits.push({
        scope: "rep",
        subject_id: r.rep_id,
        quarter_start: quarter,
        adjustment_usd: usd,
      });
  }
  return errors.length ? { edits: [], errors } : { edits, errors };
}

/** Removing what was set for this quarter; settings made earlier stay in force. */
export function removals(team: TargetRow[], quarter: string): TargetEdit[] {
  const out: TargetEdit[] = [];
  const first = team[0];
  if (first?.baseline_set_for_quarter?.startsWith(quarter))
    out.push({ scope: "team", subject_id: first.team, quarter_start: quarter });
  for (const r of team)
    if (r.adjustment_set_for_quarter?.startsWith(quarter))
      out.push({ scope: "rep", subject_id: r.rep_id, quarter_start: quarter });
  return out;
}

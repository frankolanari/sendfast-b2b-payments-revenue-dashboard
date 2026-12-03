/*
 * One colour per stage, the same on every page. Won keeps blue, the colour of money won, so no
 * open stage uses it.
 */
export const STAGE_SERIES = [
  { key: "discovery", label: "Discovery", color: "var(--chart-5)" },
  { key: "qualified", label: "Qualified", color: "var(--chart-7)" },
  { key: "proposal", label: "Proposal", color: "var(--chart-3)" },
  { key: "negotiation", label: "Negotiation", color: "var(--chart-4)" },
];

export const PART_COLOR: Record<string, string> = {
  won: "var(--chart-1)",
  ...Object.fromEntries(STAGE_SERIES.map((s) => [s.key, s.color])),
  // Wins expected from deals not yet in the forecast (the quarter-end forecast only).
  new_business: "var(--chart-6)",
};

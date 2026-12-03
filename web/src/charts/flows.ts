/**
 * Group -> outcome flow for a Sankey (owner's choice, 2026-11-25: two columns, clean; the
 * funnel shows the stage gates). Pure data shaping of the deal_outcomes card: one row per
 * group with its won, still-open and lost deals, so each group's band equals its deals.
 */
import type { Row } from "@/api/useCard";
import { toNumber } from "@/lib/format";

export const GATES = [
  "Discovery",
  "Qualified",
  "Proposal",
  "Negotiation",
] as const;
export const OUTCOMES = [
  {
    key: "won",
    label: "Won",
    color: "var(--brand-accent)",
    count: "won",
    amount: "won_usd",
  },
  {
    key: "open",
    label: "Still open",
    color: "var(--chart-neutral-bar)",
    count: "still_open",
    amount: "open_usd",
  },
  {
    key: "lost",
    label: "Lost",
    color: "var(--chart-negative)",
    count: "lost",
    amount: "lost_usd",
  },
] as const;

/**
 * After won (owner, 2026-12-01): has the account transacted since? Won deals flow on into one of these,
 * so the chart reads source → outcome → transacting.
 */
export const AFTER_WON = [
  {
    key: "paying",
    label: "Transacting",
    color: "var(--chart-positive)",
    count: "paying",
    amount: "paying_usd",
  },
  {
    key: "not_paying",
    label: "Not yet transacting",
    color: "var(--chart-neutral-bar)",
    count: "not_paying",
    amount: "not_paying_usd",
  },
] as const;
/** Every end a deal can be followed to. */
export const ENDS = [...OUTCOMES, ...AFTER_WON];

export type NodeCategory = "source" | "landing" | "outcome" | "after";
export interface FlowNode {
  name: string;
  category: NodeCategory;
  color: string;
}
export interface FlowLink {
  source: number;
  target: number;
  value: number;
  color: string;
  amount: number;
  /** For a band after won: the source group it carries. */
  group?: string;
}

/** `rows` are one dimension's groups, each with `label` and `color` (lib/groups). */
export function buildOutcomeFlow(rows: Row[]): {
  nodes: FlowNode[];
  links: FlowLink[];
} {
  const n = (v: unknown) => toNumber(v) ?? 0;
  const groups = rows.filter((r) => OUTCOMES.some((o) => n(r[o.count]) > 0));
  const outs = OUTCOMES.filter((o) => groups.some((r) => n(r[o.count]) > 0));
  const nodes: FlowNode[] = [
    ...groups.map((r) => ({
      name: String(r.label),
      category: "source" as const,
      color: String(r.color),
    })),
    ...outs.map((o) => ({
      name: o.label,
      category: "outcome" as const,
      color: o.color,
    })),
  ];
  const links: FlowLink[] = [];
  groups.forEach((r, i) =>
    outs.forEach((o, j) => {
      const value = n(r[o.count]);
      if (value > 0)
        links.push({
          source: i,
          target: groups.length + j,
          value,
          color: String(r.color),
          amount: n(r[o.amount]),
        });
    }),
  );
  // Won flows on: one band per source into transacting and into not yet transacting.
  const won = nodes.findIndex((x) => x.name === "Won");
  const after = AFTER_WON.filter((o) => groups.some((r) => n(r[o.count]) > 0));
  if (won >= 0)
    after.forEach((o) => {
      nodes.push({ name: o.label, category: "after", color: o.color });
    });
  if (won >= 0)
    groups.forEach((r) =>
      after.forEach((o) => {
        const value = n(r[o.count]);
        if (value > 0)
          links.push({
            source: won,
            target: nodes.findIndex((x) => x.name === o.label),
            value,
            color: String(r.color),
            amount: n(r[o.amount]),
            group: String(r.label),
          });
      }),
    );
  return { nodes, links };
}

/** The colour of what is not picked. */
export const FADED =
  "color-mix(in oklab, var(--chart-neutral-bar) 25%, transparent)";

/**
 * The same flow with one source, one outcome, or that pair picked out (owner, 2026-12-01):
 * everything else fades. Picked bands keep their source's colour, so an outcome shows where it
 * comes from. Names are the node names; nothing picked, nothing changes.
 */
export function isolateFlow(
  flow: { nodes: FlowNode[]; links: FlowLink[] },
  pick: { source?: string; target?: string },
): { nodes: FlowNode[]; links: FlowLink[] } {
  if (!pick.source && !pick.target) return flow;
  const on = (l: FlowLink) =>
    (!pick.source || (l.group ?? flow.nodes[l.source]!.name) === pick.source) &&
    (!pick.target || flow.nodes[l.target]!.name === pick.target);
  const afterWon = AFTER_WON.some((o) => o.label === pick.target);
  const lit = new Set(
    flow.links.filter(on).flatMap((l) => [l.source, l.target]),
  );
  return {
    nodes: flow.nodes.map((n, i) => {
      // The other end of the flow stays readable only if it is the picked one.
      const other =
        (pick.source && n.category === "source" && n.name !== pick.source) ||
        (pick.target &&
          (n.category === "outcome" || n.category === "after") &&
          n.name !== pick.target &&
          !(afterWon && n.name === "Won"));
      return lit.has(i) && !other ? n : { ...n, color: FADED };
    }),
    links: flow.links.map((l) => (on(l) ? l : { ...l, color: FADED })),
  };
}

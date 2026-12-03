import type { DocJoin, DocNode, Layer } from "./types";

/** The three columns of the model, left to right: how data moves through the warehouse. */
export const LAYERS: { id: Layer; label: string; blurb: string }[] = [
  {
    id: "staging",
    label: "Staging",
    blurb: "One table per source entity, cleaned to the schema contract.",
  },
  {
    id: "intermediate",
    label: "Intermediate",
    blurb: "Shared building blocks: identity matching, lifecycle, deal states.",
  },
  {
    id: "mart",
    label: "Marts",
    blurb: "Business logic lives here. Every dashboard figure reads a mart.",
  },
];

export const JOIN_SOURCE_LABEL: Record<DocJoin["source"], string> = {
  contract: "Foreign key in the schema contract",
  "dbt test": "Relationship test in dbt",
  "semantic entity": "Shared entity in the semantic model",
};

// ── The model canvas: cards, and the lines between their key columns ─────────────────────

export const CARD_W = 280;
export const HEAD_H = 32;
export const ROW_H = 18;
const CARD_PAD = 8;
const CARD_GAP_Y = 28;
/** A neighbour card lists this many columns until it is expanded. */
export const COLLAPSED_ROWS = 6;

export interface FocusCard {
  id: string;
  x: number;
  w: number;
  y: number;
  h: number;
  role: "center" | "up" | "down" | "join";
  /** Columns listed on the card, in order. */
  rows: string[];
  hidden: number;
}

export interface FocusEdge {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** The key columns a join connects; lineage edges have none. */
  columns?: [string, string];
  /** Both cards sit in one column: the line arcs out on their left side. */
  arc?: boolean;
  /** The `to` card is the left one, so the line is drawn from (x2,y2) back to (x1,y1). */
  reversed?: boolean;
}

export interface FocusLabel {
  text: string;
  x: number;
  y: number;
  /** A section heading (Staging, Intermediate, Marts), not a source-system name. */
  section?: boolean;
}

export interface FocusLayout {
  cards: FocusCard[];
  edges: FocusEdge[];
  width: number;
  height: number;
  labels?: FocusLabel[];
  /** Tables left out of the overview because they have no joins. */
  omitted?: string[];
}

function cardHeight(rows: number, hidden: number): number {
  return HEAD_H + rows * ROW_H + (hidden > 0 ? ROW_H : 0) + CARD_PAD;
}

/** Y of a column's row on a card (its middle). */
export function rowY(card: FocusCard, column: string): number {
  const i = card.rows.indexOf(column);
  return card.y + HEAD_H + (i < 0 ? 0 : i) * ROW_H + ROW_H / 2;
}

/** A smooth line between two points that leaves and enters sideways. */
export function linkPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const mid = (x2 - x1) / 2;
  return `M${x1},${y1} C${x1 + mid},${y1} ${x2 - mid},${y2} ${x2},${y2}`;
}

/**
 * The path of a focus-canvas edge, drawn from its `from` table to its `to` table so an arrowhead
 * at the end points the way the relationship goes. A smooth link, or an arc between two cards in
 * one column.
 */
export function edgeD(e: FocusEdge): string {
  if (!e.arc) {
    return e.reversed
      ? linkPath(e.x2, e.y2, e.x1, e.y1)
      : linkPath(e.x1, e.y1, e.x2, e.y2);
  }
  const bulge = Math.min(34 + Math.abs(e.y2 - e.y1) * 0.12, 80);
  return `M${e.x1},${e.y1} C${e.x1 - bulge},${e.y1} ${e.x2 - bulge},${e.y2} ${e.x2},${e.y2}`;
}

export type Cardinality = "many-to-one" | "one-to-one" | "many-to-many";

export interface EdgeInfo {
  kind: "join" | "lineage";
  from: { table: string; column?: string; side?: "one" | "many" };
  to: { table: string; column?: string; side?: "one" | "many" };
  cardinality?: Cardinality;
  /** Where the join is declared: contract, dbt test, or semantic entity. */
  source?: string;
}

/** A column holds each value once when it is its table's whole primary key. */
function isUnique(
  nodes: readonly DocNode[],
  table: string,
  column: string,
): boolean {
  const n = nodes.find((x) => x.id === table);
  if (!n) return false;
  return (
    (n.primaryKey.length === 1 && n.primaryKey[0] === column) ||
    (n.primaryKey.length === 0 &&
      n.columns.some((c) => c.name === column && c.key === "primary"))
  );
}

/**
 * What an edge means, for its tooltip. A join runs from the table that holds the reference (the
 * `from` side) to the one it points at (`to`). The `to` end is a referenced key, so it is "one";
 * the `from` end is "one" only when its column is that table's primary key, else "many". A lineage edge runs from a table to one built from it.
 */
export function describeEdge(
  e: Pick<FocusEdge, "from" | "to" | "columns">,
  nodes: readonly DocNode[],
  joins: readonly DocJoin[],
): EdgeInfo {
  if (!e.columns) {
    return { kind: "lineage", from: { table: e.from }, to: { table: e.to } };
  }
  const [fromColumn, toColumn] = e.columns;
  const side = (table: string, column: string) =>
    isUnique(nodes, table, column) ? ("one" as const) : ("many" as const);
  const a = side(e.from, fromColumn);
  // A declared join points at the key it references, so that end holds each value once.
  const b = "one" as const;
  const cardinality: Cardinality =
    a === "many" && b === "one"
      ? "many-to-one"
      : a === "one" && b === "one"
        ? "one-to-one"
        : "many-to-many";
  const j = joins.find(
    (x) =>
      x.from === e.from &&
      x.to === e.to &&
      x.fromColumn === fromColumn &&
      x.toColumn === toColumn,
  );
  return {
    kind: "join",
    from: { table: e.from, column: fromColumn, side: a },
    to: { table: e.to, column: toColumn, side: b },
    cardinality,
    source: j?.source,
  };
}

// ── Model overview: every table that has a join, like a relationship view ────────────────

const OV_W = 250;
const OV_GAP = 120;
const OV_PAD = 90; // room for arcs on the left of the first column
const OV_LABEL = 66; // room for the section heading and the source names
const OV_BLOCK_GAP = 70;

/**
 * The whole model's relationships on one canvas. Staging tables sit in a column per source
 * system; marts sit below, dimensions in the middle and facts on either side. Each card lists
 * only the columns that take part in a join until it is expanded. Tables with no join are left
 * out (named in `omitted`).
 */
export function overviewLayout(
  nodes: DocNode[],
  joins: DocJoin[],
  expanded: ReadonlySet<string>,
): FocusLayout {
  const keep = new Map<string, string[]>();
  const use = (id: string, col: string) => {
    const list = keep.get(id) ?? [];
    if (!list.includes(col)) keep.set(id, [...list, col]);
    else keep.set(id, list);
  };
  for (const j of joins) {
    use(j.from, j.fromColumn);
    use(j.to, j.toColumn);
  }
  const joined = nodes.filter((n) => keep.has(n.id));
  // Intermediate models have no declared joins: they are shown as a row of cards, without lines.
  const intermediate = nodes.filter((n) => n.layer === "intermediate");
  const omitted = nodes
    .filter((n) => !keep.has(n.id) && n.layer !== "intermediate")
    .map((n) => n.id);

  const make = (n: DocNode, x: number): FocusCard => {
    const all = n.columns.map((c) => c.name);
    const full = expanded.has(n.id);
    const rows = full
      ? all
      : all.filter((c) => (keep.get(n.id) ?? []).includes(c));
    const hidden = all.length - rows.length;
    return {
      id: n.id,
      x,
      w: OV_W,
      y: 0,
      h: cardHeight(rows.length, hidden),
      role: "join",
      rows,
      hidden,
    };
  };
  const stack = (cards: FocusCard[], top: number) => {
    let y = top;
    for (const c of cards) {
      c.y = y;
      y += c.h + CARD_GAP_Y;
    }
    return y - CARD_GAP_Y - top;
  };
  const step = OV_W + OV_GAP;
  const labels: FocusLabel[] = [];
  const cards: FocusCard[] = [];

  // Staging: one column per source system.
  const sources = [
    ...new Set(joined.filter((n) => n.layer === "staging").map((n) => n.group)),
  ];
  let stagingHeight = 0;
  sources.forEach((group, i) => {
    const col = joined
      .filter((n) => n.layer === "staging" && n.group === group)
      .map((n) => make(n, OV_PAD + i * step));
    labels.push({ text: group, x: OV_PAD + i * step, y: 50 });
    stagingHeight = Math.max(stagingHeight, stack(col, OV_LABEL));
    cards.push(...col);
  });
  const stagingWidth = Math.max(1, sources.length) * step - OV_GAP;

  labels.push({ text: "Staging", x: OV_PAD, y: 18, section: true });
  // Intermediate: shared building blocks, a grid of cards under their own heading.
  const perRow = Math.max(1, sources.length);
  const interHead = OV_LABEL + stagingHeight + OV_BLOCK_GAP;
  let interBottom = OV_LABEL + stagingHeight;
  if (intermediate.length) {
    labels.push({
      text: "Intermediate",
      x: OV_PAD,
      y: interHead,
      section: true,
    });
    let y = interHead + 24;
    for (let r = 0; r * perRow < intermediate.length; r++) {
      const row = intermediate
        .slice(r * perRow, (r + 1) * perRow)
        .map((n, k) => make(n, OV_PAD + k * step));
      row.forEach((c) => (c.y = y));
      cards.push(...row);
      y += Math.max(...row.map((c) => c.h)) + CARD_GAP_Y;
    }
    interBottom = y - CARD_GAP_Y;
  }
  // Marts: dimensions in the middle, facts split over the two sides by height.
  const martsHead = interBottom + OV_BLOCK_GAP;
  const martsTop = martsHead + 24;
  const marts = joined.filter((n) => n.layer === "mart");
  const martsLeft =
    OV_PAD + Math.max(0, (stagingWidth - (3 * step - OV_GAP)) / 2);
  labels.push({ text: "Marts", x: OV_PAD, y: martsHead, section: true });
  const sides: [FocusCard[], FocusCard[]] = [[], []];
  const heights = [0, 0];
  for (const n of marts.filter((n) => n.group !== "Dimension")) {
    const side = heights[0] <= heights[1] ? 0 : 1;
    const c = make(n, martsLeft + side * 2 * step);
    sides[side].push(c);
    heights[side] += c.h + CARD_GAP_Y;
  }
  const dims = marts
    .filter((n) => n.group === "Dimension")
    .map((n) => make(n, martsLeft + step));
  const sideHeights = sides.map((col) => stack(col, martsTop));
  const factsHeight = Math.max(0, ...sideHeights);
  const dimsHeight = stack(dims, martsTop);
  const offset = Math.max(0, (factsHeight - dimsHeight) / 2);
  dims.forEach((c) => (c.y += offset));
  cards.push(...sides[0], ...sides[1], ...dims);

  const card = new Map(cards.map((c) => [c.id, c]));
  const edges: FocusEdge[] = joins.map((j) => {
    const a = card.get(j.from)!;
    const b = card.get(j.to)!;
    const columns: [string, string] = [j.fromColumn, j.toColumn];
    if (a.x === b.x) {
      return {
        from: j.from,
        to: j.to,
        columns,
        arc: true,
        x1: a.x,
        y1: rowY(a, j.fromColumn),
        x2: b.x,
        y2: rowY(b, j.toColumn),
      };
    }
    const left = a.x < b.x ? a : b;
    const right = left === a ? b : a;
    return {
      from: j.from,
      to: j.to,
      columns,
      x1: left.x + left.w,
      y1: rowY(left, left === a ? j.fromColumn : j.toColumn),
      x2: right.x,
      y2: rowY(right, right === a ? j.fromColumn : j.toColumn),
      reversed: left !== a,
    };
  });
  const height = Math.max(...cards.map((c) => c.y + c.h), 0);
  const width =
    Math.max(
      stagingWidth,
      perRow * step - OV_GAP,
      martsLeft - OV_PAD + 3 * step - OV_GAP,
    ) + OV_PAD;
  return { cards, edges, width, height, labels, omitted };
}

// ── Zoom: free enough to read a column, bounded so the model never drifts out of reach ────────

export const ZOOM_MAX = 1.5;
const ZOOM_FLOOR = 0.15;

export interface ZoomRange {
  /** Zoomed all the way out: the whole model just fits the window (never below the floor). */
  min: number;
  max: number;
  /** The starting zoom: fills the width, but not so small it can't be read. */
  initial: number;
}

/** The zoom limits for a picture of this size in a window of this size. */
export function zoomRange(
  width: number,
  height: number,
  boxW: number,
  boxH: number,
): ZoomRange {
  const fitW = (boxW - 48) / (width + 8);
  const fitAll = Math.min(fitW, (boxH - 48) / (height + 8));
  const min = Math.max(ZOOM_FLOOR, Math.min(fitAll, 1));
  const initial = Math.min(
    ZOOM_MAX,
    Math.max(min, Math.min(1, Math.max(0.5, fitW))),
  );
  return { min, max: Math.max(min, ZOOM_MAX), initial };
}

export function clampZoom(z: number, r: ZoomRange): number {
  return Math.min(r.max, Math.max(r.min, z));
}

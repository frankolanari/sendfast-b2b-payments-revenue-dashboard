import { describe, expect, it } from "vitest";
import { docsData } from "./docs.generated";
import {
  clampZoom,
  describeEdge,
  overviewLayout,
  rowY,
  ZOOM_MAX,
  zoomRange,
} from "./graph";

describe("generated docs data", () => {
  it("has unique table names", () => {
    expect(new Set(docsData.nodes.map((n) => n.id)).size).toBe(
      docsData.nodes.length,
    );
  });
  it("points every metric at a table that has the column", () => {
    for (const m of docsData.metrics) {
      const node = docsData.nodes.find((n) => n.id === m.mart);
      expect(node, m.name).toBeDefined();
      expect(
        node!.columns.map((c) => c.name),
        `${m.name} -> ${m.mart}.${m.column}`,
      ).toContain(m.column);
    }
  });
});

describe("model overview", () => {
  const run = (open: string[] = []) =>
    overviewLayout(docsData.nodes, docsData.joins, new Set(open));

  it("shows every table that has a join exactly once, every intermediate model, and names the rest", () => {
    const l = run();
    const shown = new Set(docsData.joins.flatMap((j) => [j.from, j.to]));
    for (const n of docsData.nodes)
      if (n.layer === "intermediate") shown.add(n.id);
    expect(l.cards.map((c) => c.id).sort()).toEqual([...shown].sort());
    expect(l.labels!.filter((x) => x.section).map((x) => x.text)).toEqual([
      "Staging",
      "Intermediate",
      "Marts",
    ]);
    expect([...l.omitted!, ...l.cards.map((c) => c.id)].sort()).toEqual(
      docsData.nodes.map((n) => n.id).sort(),
    );
  });

  it("draws every declared join, anchored on the key columns of both cards", () => {
    const l = run();
    expect(l.edges).toHaveLength(docsData.joins.length);
    for (const e of l.edges) {
      const a = l.cards.find((c) => c.id === e.from)!;
      const b = l.cards.find((c) => c.id === e.to)!;
      expect(a.rows).toContain(e.columns![0]);
      expect(b.rows).toContain(e.columns![1]);
      expect(e.y1).toBe(
        rowY(a.x <= b.x ? a : b, e.columns![a.x <= b.x ? 0 : 1]),
      );
      if (!e.arc) expect(e.x1).toBeLessThan(e.x2);
    }
  });

  it("never overlaps cards in a column, and keeps everything inside the canvas", () => {
    const l = run();
    const byX = new Map<number, typeof l.cards>();
    for (const c of l.cards) byX.set(c.x, [...(byX.get(c.x) ?? []), c]);
    for (const col of byX.values()) {
      const s = [...col].sort((a, b) => a.y - b.y);
      s.slice(1).forEach((c, i) =>
        expect(c.y).toBeGreaterThanOrEqual(s[i].y + s[i].h),
      );
    }
    for (const c of l.cards) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y + c.h).toBeLessThanOrEqual(l.height + 0.001);
      expect(c.x + c.w).toBeLessThanOrEqual(l.width + 0.001);
    }
    for (const e of l.edges.filter((e) => e.arc))
      expect(e.x1 - 80).toBeGreaterThanOrEqual(-10);
  });

  it("lists only the join columns until a card is expanded", () => {
    const l = run();
    const accounts = l.cards.find((c) => c.id === "dim_accounts")!;
    expect(accounts.hidden).toBeGreaterThan(0);
    const open = run(["dim_accounts"]).cards.find(
      (c) => c.id === "dim_accounts",
    )!;
    expect(open.hidden).toBe(0);
    expect(open.rows.length).toBe(
      docsData.nodes.find((n) => n.id === "dim_accounts")!.columns.length,
    );
  });
});

describe("describeEdge", () => {
  it("reads a foreign key into a primary key as many to one, pointing at the referenced table", () => {
    const j = docsData.joins.find(
      (x) => x.from === "fct_rep_quarter" && x.to === "dim_reps",
    )!;
    const info = describeEdge(
      { from: j.from, to: j.to, columns: [j.fromColumn, j.toColumn] },
      docsData.nodes,
      docsData.joins,
    );
    expect(info.kind).toBe("join");
    expect(info.cardinality).toBe("many-to-one");
    expect(info.from.side).toBe("many");
    expect(info.to.side).toBe("one");
    expect(info.source).toBe(j.source);
  });

  it("describes every declared join, and a lineage edge has no columns", () => {
    for (const j of docsData.joins) {
      const info = describeEdge(
        { from: j.from, to: j.to, columns: [j.fromColumn, j.toColumn] },
        docsData.nodes,
        docsData.joins,
      );
      expect(info.cardinality, `${j.from}→${j.to}`).toBeDefined();
      expect(info.source).toBe(j.source);
    }
    expect(describeEdge({ from: "a", to: "b" }, [], []).kind).toBe("lineage");
  });

  it("flags a reversed line when the target card is on the left", () => {
    const l = overviewLayout(docsData.nodes, docsData.joins, new Set());
    for (const e of l.edges) {
      const from = l.cards.find((c) => c.id === e.from)!;
      const to = l.cards.find((c) => c.id === e.to)!;
      if (!e.arc) expect(!!e.reversed).toBe(to.x < from.x);
    }
  });
});

describe("zoom range", () => {
  it("keeps every zoom between the whole model fitting the window and a fixed maximum", () => {
    const l = overviewLayout(docsData.nodes, docsData.joins, new Set());
    for (const [w, h] of [
      [390, 600],
      [800, 600],
      [1600, 1000],
      [3840, 2160],
    ]) {
      const r = zoomRange(l.width, l.height, w, h);
      expect(r.min).toBeGreaterThanOrEqual(0.15);
      expect(r.min).toBeLessThanOrEqual(r.max);
      expect(r.max).toBe(ZOOM_MAX);
      expect(r.initial).toBeGreaterThanOrEqual(r.min);
      expect(r.initial).toBeLessThanOrEqual(r.max);
      expect(clampZoom(100, r)).toBe(r.max);
      expect(clampZoom(0.0001, r)).toBe(r.min);
    }
  });

  it("at its smallest the whole model fits the window (unless that would be below the floor)", () => {
    const l = overviewLayout(docsData.nodes, docsData.joins, new Set());
    const r = zoomRange(l.width, l.height, 1600, 1000);
    expect((l.width + 8) * r.min).toBeLessThanOrEqual(1600 - 48 + 1);
    expect((l.height + 8) * r.min).toBeLessThanOrEqual(1000 - 48 + 1);
  });
});

/** Labelled figures in place of written findings (owner, 2026-11-30), with the fairness rules. */
import { describe, expect, it } from "vitest";
import {
  repPipelineFigures,
  repsBelowFigures,
  velocityFigures,
} from "./figures";

const text = (f: { figures: { label: string; value: string }[] }) =>
  f.figures.map((x) => `${x.label}: ${x.value}`).join(" | ");

describe("reps forecast below target", () => {
  it("counts them against the reps who have a target", () => {
    const rows = [{ reps_below: 6, reps_with_target: 11 }];
    expect(text(repsBelowFigures(rows))).toBe(
      "Forecast below target: 6 of 11 reps",
    );
  });

  it("says so when no rep is below", () => {
    expect(text(repsBelowFigures([]))).toBe("Forecast below target: no rep");
  });
});

describe("open pipeline by rep", () => {
  const row = (name: string, share: number) => ({
    owner_id: name,
    rep_name: name,
    open_pipeline_usd: 1000,
    past_due_share: share,
  });

  it("names the largest past-due share and highlights it from a tenth", () => {
    const got = repPipelineFigures([row("A", 0.05), row("B", 0.4)]);
    expect(text(got)).toBe("Largest past-due share: B 40%");
    expect(got.highlight?.rep_name).toBe("B");
  });

  it("does not highlight a small share", () => {
    const got = repPipelineFigures([row("A", 0.05), row("B", 0.02)]);
    expect(got.highlight).toBeUndefined();
  });

  it("says none when nothing is past due", () => {
    expect(text(repPipelineFigures([row("A", 0), row("B", 0)]))).toBe(
      "Past close date: none",
    );
  });

  it("gives one rep's own figures instead of comparing", () => {
    expect(text(repPipelineFigures([row("A", 0.4)]))).toBe(
      "Open: $1K | Past close date: 40%",
    );
  });

  it("has nothing to show without pipeline", () => {
    expect(repPipelineFigures([]).figures).toEqual([]);
  });
});

describe("sales velocity", () => {
  const total = { closed_deals: 50, velocity_usd_per_day: 4000 };
  const group = (label: string, v: number, closed = 20) => ({
    grp: label,
    label,
    closed_deals: closed,
    velocity_usd_per_day: v,
  });

  it("gives the total and the highest group that can be ranked", () => {
    const got = velocityFigures(
      total,
      [group("SMB", 100), group("Enterprise", 900), group("Mid", 5000, 3)],
      "segment",
    );
    expect(text(got)).toBe(
      "Won revenue per day: $4K | Highest segment: Enterprise $900",
    );
    expect(got.highlight?.grp).toBe("Enterprise");
  });

  it("never ranks the unknown group, or one group alone", () => {
    const got = velocityFigures(
      total,
      [group("unknown", 900), group("SMB", 100)],
      "segment",
    );
    expect(text(got)).toBe("Won revenue per day: $4K");
    expect(got.highlight).toBeUndefined();
  });

  it("says when too few deals closed to measure it", () => {
    expect(text(velocityFigures({ closed_deals: 3 }, [], "segment"))).toBe(
      "Too few closed deals to measure: under 10",
    );
  });
});

import { describe, expect, it } from "vitest";
import { barHeights, columnWeights } from "./skeleton";

describe("loading placeholder shapes (owner, 2026-12-03)", () => {
  it("bars are fixed, so a loading card looks the same every visit", () => {
    expect(barHeights(8)).toEqual([45, 70, 55, 85, 62, 92, 50, 75]);
    expect(barHeights(8)).toEqual(barHeights(8));
  });
  it("any number of bars, each a believable height", () => {
    const bars = barHeights(13);
    expect(bars).toHaveLength(13);
    expect(bars.every((h) => h >= 30 && h <= 100)).toBe(true);
    expect(barHeights(0)).toEqual([]);
  });
  it("a table's first column, a name, is twice as wide as the rest", () => {
    expect(columnWeights(4)).toEqual([2, 1, 1, 1]);
    expect(columnWeights(1)).toEqual([2]);
    expect(columnWeights(0)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { goalBar } from "./goalBar";

describe("goalBar", () => {
  it("ends the bar at the target while it isn't reached", () => {
    expect(goalBar(372600, 2825000, 30)).toEqual({
      reached: 4,
      over: 0,
      targetAt: 1,
    });
  });
  it("puts the target inside the bar once it is passed", () => {
    expect(goalBar(150, 100, 30)).toEqual({
      reached: 20,
      over: 10,
      targetAt: 100 / 150,
    });
  });
  it("never looks complete short of the target, or level just past it", () => {
    expect(goalBar(999, 1000, 30).reached).toBe(29);
    expect(goalBar(1001, 1000, 30)).toMatchObject({ reached: 29, over: 1 });
    expect(goalBar(1000, 1000, 30)).toMatchObject({ reached: 30, over: 0 });
  });
  it("shows a first notch for any progress, and none for nothing", () => {
    expect(goalBar(1, 1000, 30).reached).toBe(1);
    expect(goalBar(0, 1000, 30).reached).toBe(0);
  });
  it("has no marker without a target", () => {
    expect(goalBar(500, null, 30)).toEqual({
      reached: 0,
      over: 0,
      targetAt: null,
    });
    expect(goalBar(500, 0, 30).targetAt).toBeNull();
  });
});

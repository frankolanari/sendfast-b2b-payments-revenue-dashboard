import { describe, expect, it } from "vitest";
import {
  cardParams,
  chartFilters,
  closeFocus,
  defaultPeriod,
  focusCross,
  openFocus,
  parseFilters,
  serializeFilters,
  setFocusFilter,
  withFocus,
} from "./filters";

const Q4 = "q:2026-4";

describe("page defaults", () => {
  it("opens Forecast and Team on the current quarter, other pages on 12 months", () => {
    expect(defaultPeriod("/forecast")).toBe(Q4);
    expect(defaultPeriod("/team")).toBe(Q4);
    // The dashboard opens on Pipeline, so the bare address uses its period.
    expect(defaultPeriod("/")).toBe("t12");
    expect(defaultPeriod("/pipeline")).toBe("t12");
  });
  it("keeps a chosen period in the URL when it isn't the page's default", () => {
    expect(serializeFilters({ period: "t12" }, Q4)).toBe("?period=t12");
    expect(serializeFilters({ period: Q4 }, Q4)).toBe("");
    expect(parseFilters("", Q4).period).toBe(Q4);
  });
});

describe("filters inside a focused card", () => {
  const page = { period: "t12", segment: "smb" };

  it("apply to that card alone while its window is open", () => {
    openFocus("won");
    setFocusFilter({ period: "m:2026-09", owner_id: "7" });
    const own = chartFilters(withFocus(page), "won");
    expect(own).toMatchObject({ period: "m:2026-09", owner_id: "7" });
    expect(own.segment).toBeUndefined();
    expect(chartFilters(withFocus(page), "other")).toMatchObject(page);
    closeFocus();
  });

  it("are gone when the window closes", () => {
    openFocus("won");
    setFocusFilter({ period: "m:2026-09" });
    closeFocus();
    expect(chartFilters(withFocus(page), "won")).toMatchObject(page);
    openFocus("won");
    expect(chartFilters(withFocus(page), "won")).toMatchObject(page);
    closeFocus();
  });

  it("never reach the URL, and old links that carry them are ignored", () => {
    openFocus("won");
    setFocusFilter({ period: "m:2026-09" });
    expect(serializeFilters(withFocus(page), "t12")).toBe("?segment=smb");
    closeFocus();
    const old = parseFilters("?at.won=period%3Dm%253A2026-09", Q4);
    expect(old.charts).toBeUndefined();
  });

  it("take a click on a bar for the focused card, not the page", () => {
    openFocus("won");
    expect(focusCross(page, "lead_source", "partner")).toBe(true);
    expect(chartFilters(withFocus(page), "won").lead_source).toBe("partner");
    // Clicking the same thing again clears it.
    focusCross(page, "lead_source", "partner");
    expect(chartFilters(withFocus(page), "won").lead_source).toBeUndefined();
    closeFocus();
    expect(focusCross(page, "lead_source", "partner")).toBe(false);
  });
});

describe("dates and basis sent to queries", () => {
  it("turns any period into start and end dates", () => {
    expect(
      cardParams("sales_headline", parseFilters("?period=w:2026-10-01:2")),
    ).toEqual({ date_from: "2026-10-08", date_to: "2026-10-14" });
  });
  it("bases ratios on 90 days unless told otherwise", () => {
    const f = parseFilters("", Q4);
    expect(cardParams("sales_ratios", f).basis_days).toBe("90");
    expect(cardParams("sales_ratios", { ...f, basis: "30" }).basis_days).toBe(
      "30",
    );
    expect(
      cardParams("sales_ratios", { ...f, basis: "period" }).basis_days,
    ).toBeUndefined();
    expect(parseFilters("?basis=zero").basis).toBeUndefined();
    expect(parseFilters("?basis=45").basis).toBe("45");
  });
  it("names the quarter a period ends in, never past the data", () => {
    const quarter = (period: string) =>
      cardParams("pipeline_movement", { period }).quarter_start;
    expect(quarter("m:2026-08")).toBe("2026-07-01");
    expect(quarter("y:2026")).toBe("2026-10-01");
    expect(quarter("all")).toBe("2026-10-01");
    expect(quarter("t12")).toBe("2026-10-01");
  });
});

import { describe, expect, it } from "vitest";
import {
  cardParams,
  chartFilters,
  defaultPeriod,
  parseFilters,
  serializeFilters,
} from "./filters";

const Q4 = "q:2026-4";

describe("page defaults", () => {
  it("opens Overview and Team on the current quarter, other pages on 12 months", () => {
    expect(defaultPeriod("/overview")).toBe(Q4);
    expect(defaultPeriod("/team")).toBe(Q4);
    expect(defaultPeriod("/")).toBe(Q4);
    expect(defaultPeriod("/pipeline")).toBe("t12");
  });
  it("keeps a chosen period in the URL when it isn't the page's default", () => {
    expect(serializeFilters({ period: "t12" }, Q4)).toBe("?period=t12");
    expect(serializeFilters({ period: Q4 }, Q4)).toBe("");
    expect(parseFilters("", Q4).period).toBe(Q4);
  });
});

describe("a chart's own filter", () => {
  const search = "?segment=smb&at.won=period%3Dm%253A2026-09%26owner_id%3D7";

  it("round-trips through the URL", () => {
    const f = parseFilters(
      serializeFilters(
        {
          period: "t12",
          segment: "smb",
          charts: { won: { period: "m:2026-09", owner_id: "7" } },
        },
        "t12",
      ),
    );
    expect(f.charts).toEqual({
      won: { period: "m:2026-09", owner_id: "7" },
    });
    expect(parseFilters(search).charts?.won?.owner_id).toBe("7");
  });
  it("detaches the chart: the page filter no longer applies to it", () => {
    const f = parseFilters(search);
    const own = chartFilters(f, "won");
    expect(own.period).toBe("m:2026-09");
    expect(own.owner_id).toBe("7");
    expect(own.segment).toBeUndefined();
    expect(chartFilters(f, "other")).toBe(f);
  });
  it("ignores junk", () => {
    const f = parseFilters("?at.won=period%3Dforever%26junk%3D1", Q4);
    expect(f.charts?.won).toEqual({ period: Q4 });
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

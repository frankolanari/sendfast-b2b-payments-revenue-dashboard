import { describe, expect, it } from "vitest";
import {
  AS_OF,
  monthKey,
  quarterKey,
  rangeKey,
  resolvePeriod,
  weekKey,
  weekStartsAfter,
} from "./period";

const dates = (key: string) => {
  const p = resolvePeriod(key)!;
  return [p.from, p.to];
};

describe("presets", () => {
  it("keep their dates and wording", () => {
    expect(dates("t12")).toEqual(["2025-11-01", "2026-10-31"]);
    expect(dates("all")).toEqual([null, null]);
    expect(resolvePeriod("sep2026")!.phrase).toBe("in Sep 2026");
    expect(resolvePeriod("t12")!.phrase).toBe("in the last 12 months");
    expect(AS_OF).toBe("2026-10-31");
  });
});

describe("calendar periods", () => {
  it("quarter", () => {
    expect(dates(quarterKey(2026, 4))).toEqual(["2026-10-01", "2026-12-31"]);
    expect(resolvePeriod("q:2026-1")!.label).toBe("Q1 2026");
  });
  it("month, including a leap February", () => {
    expect(dates(monthKey("2028-02"))).toEqual(["2028-02-01", "2028-02-29"]);
    expect(resolvePeriod("m:2026-10")!.label).toBe("Oct 2026");
  });
  it("year", () => {
    expect(dates("y:2026")).toEqual(["2026-01-01", "2026-12-31"]);
  });
});

describe("weeks count seven days from the chosen date", () => {
  it("week 1 starts on the date; later weeks follow", () => {
    expect(dates(weekKey("2026-10-01", 1))).toEqual([
      "2026-10-01",
      "2026-10-07",
    ]);
    expect(dates(weekKey("2026-10-03", 2))).toEqual([
      "2026-10-10",
      "2026-10-16",
    ]);
  });
  it("is still seven days across a month end, marked part week past the data", () => {
    const p = resolvePeriod(weekKey("2026-10-01", 5))!;
    expect([p.from, p.to]).toEqual(["2026-10-29", "2026-11-04"]);
    expect(p.label).toBe("Week 5 · Oct 29 – Nov 4, 2026");
    expect(p.partial).toBe(true);
    expect(resolvePeriod(weekKey("2026-10-01", 4))!.partial).toBe(false);
  });
  it("counts the weeks that have started by the last day of data", () => {
    expect(weekStartsAfter("2026-10-01")).toBe(5);
    expect(weekStartsAfter("2026-10-31")).toBe(1);
  });
});

describe("date ranges", () => {
  it("takes a start and an end", () => {
    const p = resolvePeriod(rangeKey("2026-10-01", "2026-10-30"))!;
    expect([p.from, p.to]).toEqual(["2026-10-01", "2026-10-30"]);
    expect(p.label).toBe("Oct 1 – Oct 30, 2026");
  });
  it("names both years when they differ", () => {
    expect(resolvePeriod("d:2025-12-01..2026-01-15")!.label).toBe(
      "Dec 1, 2025 – Jan 15, 2026",
    );
  });
});

describe("junk", () => {
  it.each([
    "forever",
    "q:2026-5",
    "m:2026-13",
    "w:2026-10-01:0",
    "w:2026-02-30:1",
    "d:2026-10-30..2026-10-01",
    "d:2026-10-01",
    "y:26",
    "toString",
  ])("refuses %s", (key) => {
    expect(resolvePeriod(key)).toBeNull();
  });
});

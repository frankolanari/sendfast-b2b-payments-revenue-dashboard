import { searchRows, sortRowsBy } from "./table";
import { describe, expect, it } from "vitest";
import { columnLabel, formatCell, toCsv, visibleColumns } from "./table";

describe("generic table", () => {
  it("labels and formats by column name", () => {
    expect(columnLabel("revenue_at_risk_usd")).toBe("Revenue at risk");
    expect(formatCell("amount_usd", 1234567.4)).toBe("$1,234,567");
    expect(formatCell("win_rate", "0.331")).toBe("33.1%");
    expect(formatCell("created_date", "2026-09-01T00:00:00Z")).toBe(
      "Sep 1, 2026",
    );
    expect(formatCell("segment", "mid_market")).toBe("Mid-market");
    expect(formatCell("deals", null)).toBe("–");
  });
  it("hides ids and internal keys", () => {
    expect(
      visibleColumns([{ account_id: "1", name: "A", __x: 1, stage_rank: 2 }]),
    ).toEqual(["name"]);
  });
  it("writes safe CSV", () => {
    expect(toCsv([{ a: 'x,"y"', b: "=HYPERLINK(1)", c: -5 }])).toBe(
      'a,b,c\n"x,""y""",\'=HYPERLINK(1),-5',
    );
  });
});

describe("searching and sorting a list", () => {
  const rows = [
    { who: "Kemi", company: "Volta", usd: 50, on: "2026-01-02" },
    { who: "Ada", company: "Ivory", usd: 900, on: "2026-03-09" },
    { who: "Ada", company: "Nile", usd: null, on: null },
  ];
  const names = (r: Record<string, unknown>[]) => r.map((x) => x.company);

  it("finds text in the chosen columns only, whatever the case", () => {
    expect(names(searchRows(rows, "ada", ["who", "company"]))).toEqual([
      "Ivory",
      "Nile",
    ]);
    expect(searchRows(rows, "ada", ["company"])).toEqual([]);
    expect(searchRows(rows, " ", ["company"])).toHaveLength(3);
  });

  it("sorts numbers, dates and names either way, blanks last", () => {
    expect(names(sortRowsBy(rows, "usd", "desc"))).toEqual([
      "Ivory",
      "Volta",
      "Nile",
    ]);
    expect(names(sortRowsBy(rows, "on", "asc"))).toEqual([
      "Volta",
      "Ivory",
      "Nile",
    ]);
    expect(names(sortRowsBy(rows, "company", "asc"))).toEqual([
      "Ivory",
      "Nile",
      "Volta",
    ]);
  });

  it("leaves the order alone when no column is chosen", () => {
    expect(names(sortRowsBy(rows, undefined, "asc"))).toEqual(names(rows));
  });
});

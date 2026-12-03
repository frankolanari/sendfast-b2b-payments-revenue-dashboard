import { describe, expect, it } from "vitest";
import { fromParam, summary, toggle, toParam } from "./multiSelect";

const ALL = ["smb", "mid_market", "enterprise"];

describe("choosing several values (owner, 2026-12-02)", () => {
  it("picking one leaves All", () => {
    expect(toggle([], "smb", ALL)).toEqual(["smb"]);
  });
  it("picking more adds them; unpicking the last goes back to All", () => {
    expect(toggle(["smb"], "enterprise", ALL)).toEqual(["smb", "enterprise"]);
    expect(toggle(["smb"], "smb", ALL)).toEqual([]);
  });
  it("picking every value is the same as All", () => {
    expect(toggle(["smb", "mid_market"], "enterprise", ALL)).toEqual([]);
  });
  it("keeps the options' order, whatever the clicking order", () => {
    expect(toggle(["enterprise"], "smb", ALL)).toEqual(["smb", "enterprise"]);
  });
  it("travels as one comma list, empty meaning All", () => {
    expect(toParam(["smb", "enterprise"])).toBe("smb,enterprise");
    expect(toParam([])).toBeUndefined();
    expect(fromParam("smb,enterprise")).toEqual(["smb", "enterprise"]);
    expect(fromParam(undefined)).toEqual([]);
  });
  it("says what is chosen in a few words", () => {
    const label = (v: string) => v.toUpperCase();
    expect(summary([], label)).toBe("All");
    expect(summary(["smb"], label)).toBe("SMB");
    expect(summary(["smb", "enterprise"], label)).toBe("SMB, ENTERPRISE");
    expect(summary(["a", "b", "c"], label)).toBe("A + 2 more");
  });
});

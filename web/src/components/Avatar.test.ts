import { describe, expect, it } from "vitest";
import { initials, tintOf } from "./Avatar";

describe("avatars", () => {
  it("takes the first letters of the first two names", () => {
    expect(initials("Ada Okafor")).toBe("AO");
    expect(initials("kemi")).toBe("K");
    expect(initials("Mary Jane Watson")).toBe("MJ");
  });
  it("gives a person the same colour every time", () => {
    expect(tintOf("70000010")).toBe(tintOf("70000010"));
    expect(tintOf("70000010")).toMatch(/^var\(--chart-\d\)$/);
  });
});

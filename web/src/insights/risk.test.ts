import { describe, expect, it } from "vitest";
import { accountInsight } from "./risk";

describe("account title", () => {
  it("says where the account stands, and asks for one", () => {
    expect(accountInsight({ name: "J", health_status: "watch" }).title).toBe(
      "J is on watch",
    );
    expect(accountInsight(undefined).title).toMatch(/Pick an account/);
  });
});

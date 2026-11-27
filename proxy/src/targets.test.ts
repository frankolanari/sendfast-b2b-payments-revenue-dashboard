import { describe, expect, it, vi } from "vitest";
import { createApp, type AppConfig } from "./query";
import { checkEdit, editingAllowed, type TargetStore } from "./targets";

const LOCAL = { TARGET_EDITS: "local", DATA_DB_HOST: "localhost" };

function server({ known = true, editable = true, fail = false } = {}) {
  const query = vi.fn<AppConfig["query"]>(async () => ({
    fields: [{ name: "known", dataTypeID: 16 }],
    rows: [[known]],
  }));
  const write = vi.fn<TargetStore["write"]>(async () => {
    if (fail) throw new Error("password authentication failed: secret-detail");
  });
  const app = createApp({
    query,
    targets: editable ? { write } : undefined,
  });
  return { app, query, write };
}

const put = (
  app: ReturnType<typeof createApp>,
  body: unknown,
  headers: Record<string, string> = {},
  url = "http://localhost:8788/api/targets",
) =>
  app.request(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const REP = {
  scope: "rep",
  subject_id: "70000006",
  quarter_start: "2026-10-01",
  adjustment_usd: -20000,
};
const TEAM = {
  scope: "team",
  subject_id: "mid_market",
  quarter_start: "2026-10-01",
  growth_pct: 0.15,
};

describe("editingAllowed", () => {
  it("needs the setting and a database on this machine", () => {
    expect(editingAllowed(LOCAL)).toBe(true);
    expect(editingAllowed({ ...LOCAL, DATA_DB_HOST: "127.0.0.1" })).toBe(true);
    expect(editingAllowed({ DATA_DB_HOST: "localhost" })).toBe(false);
    expect(
      editingAllowed({ ...LOCAL, DATA_DB_HOST: "db.example.supabase.co" }),
    ).toBe(false);
  });
});

describe("checkEdit", () => {
  it("accepts a rep adjustment, a team rate and a team amount", () => {
    expect(checkEdit(REP)).toEqual([]);
    expect(checkEdit(TEAM)).toEqual([]);
    expect(
      checkEdit({ ...TEAM, growth_pct: undefined, baseline_usd: 150000 }),
    ).toEqual([]);
  });
  it("accepts a removal: no value, or null", () => {
    expect(checkEdit({ ...REP, adjustment_usd: null })).toEqual([]);
    expect(checkEdit({ ...TEAM, growth_pct: undefined })).toEqual([]);
  });
  it.each([
    ["not an object", [REP]],
    ["unknown scope", { ...REP, scope: "company" }],
    ["missing subject", { ...REP, subject_id: "" }],
    ["odd characters", { ...REP, subject_id: "1; drop table x --" }],
    ["mid-quarter date", { ...REP, quarter_start: "2026-11-01" }],
    ["not a date", { ...REP, quarter_start: "Q4" }],
    ["text amount", { ...REP, adjustment_usd: "100" }],
    ["infinite amount", { ...REP, adjustment_usd: Infinity }],
    ["huge amount", { ...REP, adjustment_usd: 2e9 }],
    ["negative baseline", { ...TEAM, growth_pct: null, baseline_usd: -1 }],
    ["growth below range", { ...TEAM, growth_pct: -1 }],
    ["growth above range", { ...TEAM, growth_pct: 6 }],
    ["two team values", { ...TEAM, baseline_usd: 1000 }],
    ["team adjustment", { ...TEAM, growth_pct: null, adjustment_usd: 1 }],
    ["rep baseline", { ...REP, adjustment_usd: null, baseline_usd: 1 }],
    ["unknown field", { ...REP, target_usd: 5 }],
  ])("refuses %s", (_, body) => {
    expect(checkEdit(body).length).toBeGreaterThan(0);
  });
});

describe("PUT /api/targets", () => {
  it("saves a valid edit with bound values", async () => {
    const { app, write } = server();
    expect((await put(app, REP)).status).toBe(200);
    const [text, values] = write.mock.calls[0]!;
    expect(text).toMatch(/insert into app\.sales_targets/);
    expect(text).not.toContain("70000006");
    expect(values).toEqual([
      "rep",
      "70000006",
      "2026-10-01",
      null,
      null,
      -20000,
    ]);
  });
  it("removes the edit when no value is given", async () => {
    const { app, write } = server();
    expect((await put(app, { ...REP, adjustment_usd: null })).status).toBe(200);
    const [text, values] = write.mock.calls[0]!;
    expect(text).toMatch(/delete from app\.sales_targets/);
    expect(values).toEqual(["rep", "70000006", "2026-10-01"]);
  });
  it("refuses invalid input with 400 and writes nothing", async () => {
    const { app, write } = server();
    expect((await put(app, { ...REP, adjustment_usd: "x" })).status).toBe(400);
    expect((await put(app, "not json")).status).toBe(400);
    expect(write).not.toHaveBeenCalled();
  });
  it("refuses a rep or quarter without targets and writes nothing", async () => {
    const { app, write } = server({ known: false });
    expect((await put(app, REP)).status).toBe(400);
    expect(write).not.toHaveBeenCalled();
  });
  it("is off unless a store is configured", async () => {
    const { app } = server({ editable: false });
    expect((await put(app, REP)).status).toBe(403);
    const status = await app.request("/api/targets");
    expect(await status.json()).toEqual({ editable: false });
  });
  it("says when editing is on", async () => {
    const status = await server().app.request("/api/targets");
    expect(await status.json()).toEqual({ editable: true });
  });
  it("refuses requests from another site or host name", async () => {
    const { app, write } = server();
    const foreign = await put(app, REP, { Origin: "https://example.com" });
    expect(foreign.status).toBe(403);
    const rebound = await put(app, REP, {}, "http://evil.test/api/targets");
    expect(rebound.status).toBe(403);
    const form = await put(app, JSON.stringify(REP), {
      "Content-Type": "text/plain",
    });
    expect(form.status).toBe(415);
    expect(write).not.toHaveBeenCalled();
  });
  it("accepts the local web app as origin", async () => {
    const { app } = server();
    const res = await put(app, REP, { Origin: "http://localhost:5174" });
    expect(res.status).toBe(200);
  });
  it("turns a database failure into 502 without leaking details", async () => {
    const { app } = server({ fail: true });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put(app, REP);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("secret-detail");
    log.mockRestore();
  });
});

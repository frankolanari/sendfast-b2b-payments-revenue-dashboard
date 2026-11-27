/**
 * The one write path in the product: edits to sales targets (docs/proposals, section 3). It
 * connects as target_writer, which can write app.sales_targets and nothing else. There is no
 * login yet, so it is on only on a developer's machine, for requests addressed to that machine.
 */
import type { Hono } from "hono";
import type { Env } from "./postgres";

export interface TargetStore {
  /** Runs one write as target_writer, with bound values. */
  write: (text: string, values: (string | number | null)[]) => Promise<unknown>;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const FIELDS = ["baseline_usd", "growth_pct", "adjustment_usd"] as const;
const LIMITS: Record<(typeof FIELDS)[number], [number, number]> = {
  baseline_usd: [0, 1e9],
  growth_pct: [-0.9, 5],
  adjustment_usd: [-1e9, 1e9],
};
const QUARTER_RE = /^20\d{2}-(01|04|07|10)-01$/;
const SUBJECT_RE = /^[A-Za-z0-9_-]{1,120}$/;

export function editingAllowed(env: Env): boolean {
  return (
    env.TARGET_EDITS === "local" && LOCAL_HOSTS.has(env.DATA_DB_HOST ?? "")
  );
}

/** Validate one edit. Returns errors, or []. All values null or absent means "remove". */
export function checkEdit(body: unknown): string[] {
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return ["the body must be an object"];
  const edit = body as Record<string, unknown>;
  const errors: string[] = [];
  const known = new Set<string>([
    "scope",
    "subject_id",
    "quarter_start",
    ...FIELDS,
  ]);
  for (const name of Object.keys(edit))
    if (!known.has(name)) errors.push(`unknown field ${name}`);
  if (edit.scope !== "team" && edit.scope !== "rep")
    errors.push("scope must be team or rep");
  if (typeof edit.subject_id !== "string" || !SUBJECT_RE.test(edit.subject_id))
    errors.push("subject_id must name a team or a rep");
  if (
    typeof edit.quarter_start !== "string" ||
    !QUARTER_RE.test(edit.quarter_start)
  )
    errors.push("quarter_start must be the first day of a quarter");
  const given = FIELDS.filter((f) => edit[f] !== undefined && edit[f] !== null);
  for (const field of given) {
    const value = edit[field];
    const [low, high] = LIMITS[field];
    if (typeof value !== "number" || !(value >= low && value <= high))
      errors.push(`${field} must be a number from ${low} to ${high}`);
  }
  if (edit.scope === "team") {
    if (given.includes("adjustment_usd"))
      errors.push("a team takes a baseline or a growth rate");
    else if (given.length > 1)
      errors.push("give a baseline or a growth rate, not both");
  }
  if (edit.scope === "rep" && given.some((f) => f !== "adjustment_usd"))
    errors.push("a rep takes an adjustment only");
  return errors;
}

// Asked of the marts as bi_reader: is there a target row for this team or rep and quarter?
const KNOWN_SQL = `select exists (
  select 1 from analytics.fct_sales_targets
  where quarter_start = $3::date
    and case $1::text when 'team' then team else rep_id end = $2::text
) as known`;

const UPSERT_SQL = `insert into app.sales_targets
  (scope, subject_id, quarter_start, baseline_usd, growth_pct, adjustment_usd)
values ($1, $2, $3::date, $4::numeric, $5::numeric, $6::numeric)
on conflict (scope, subject_id, quarter_start) do update set
  baseline_usd = excluded.baseline_usd,
  growth_pct = excluded.growth_pct,
  adjustment_usd = excluded.adjustment_usd`;

const DELETE_SQL = `delete from app.sales_targets
where scope = $1 and subject_id = $2 and quarter_start = $3::date`;

type Read = (text: string, values: string[]) => Promise<{ rows: unknown[][] }>;

/** True when the request names this machine and doesn't come from another site's page. */
function isLocalRequest(url: string, origin: string | undefined): boolean {
  const local = (address: string) =>
    URL.canParse(address) && LOCAL_HOSTS.has(new URL(address).hostname);
  return local(url) && (origin === undefined || local(origin));
}

export function addTargetRoutes(
  app: Hono,
  read: Read,
  store: TargetStore | undefined,
): void {
  app.get("/api/targets", (c) => c.json({ editable: store !== undefined }));

  app.put("/api/targets", async (c) => {
    if (!store) return c.json({ error: "target editing is off" }, 403);
    if (!isLocalRequest(c.req.url, c.req.header("origin")))
      return c.json({ error: "targets can only be edited locally" }, 403);
    // A form on another site cannot send JSON without the browser asking permission first.
    if (!c.req.header("content-type")?.startsWith("application/json"))
      return c.json({ error: "send JSON" }, 415);
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "body must be JSON" }, 400);
    }
    const errors = checkEdit(body);
    if (errors.length)
      return c.json({ error: "invalid target", details: errors }, 400);

    const edit = body as Record<string, string | number | null | undefined>;
    const key = [
      edit.scope as string,
      edit.subject_id as string,
      edit.quarter_start as string,
    ];
    const values = FIELDS.map((f) => (edit[f] ?? null) as number | null);
    try {
      const found = await read(KNOWN_SQL, key);
      if (found.rows[0]?.[0] !== true)
        return c.json(
          { error: "no targets for that team or rep in that quarter" },
          400,
        );
      if (values.every((v) => v === null)) await store.write(DELETE_SQL, key);
      else await store.write(UPSERT_SQL, [...key, ...values]);
    } catch (err) {
      console.error("targets:", (err as Error).message);
      return c.json({ error: "the target could not be saved" }, 502);
    }
    return c.json({ status: "saved" });
  });
}

/** Connection settings and value formats shared by the Node and Workers entry points. */
import pg from "pg";

export type Env = Record<string, string | undefined>;

function need(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Set ${name} (see .env.example).`);
  return value;
}

const OPTIONS = "-c timezone=UTC -c statement_timeout=30000";

function connection(env: Env, role: "BI_READER" | "TARGET_WRITER") {
  return {
    host: need(env, "DATA_DB_HOST"),
    port: Number(need(env, "DATA_DB_HOST_PORT")),
    database: need(env, "DATA_DB_NAME"),
    user: need(env, `${role}_USER`),
    password: need(env, `${role}_PASSWORD`),
    ssl: env.DATA_DB_SSLMODE === "require",
  };
}

/** The dashboard's read connection: bi_reader, in read-only sessions. */
export function databaseConfig(env: Env): pg.ClientConfig {
  return {
    ...connection(env, "BI_READER"),
    options: `${OPTIONS} -c default_transaction_read_only=on`,
  };
}

/** The target editor's connection: target_writer, which can write one table. */
export function writerConfig(env: Env): pg.ClientConfig {
  return { ...connection(env, "TARGET_WRITER"), options: OPTIONS };
}

// Values in their JSON form: numbers as numbers, dates as UTC instants (D15).
const asNumber = (v: string) => Number(v);
const asInstant = (v: string) =>
  new Date(v.length === 10 ? `${v}T00:00:00Z` : v)
    .toISOString()
    .replace(".000Z", "Z");

export function setTypeParsers(): void {
  pg.types.setTypeParser(20, asNumber); // bigint
  pg.types.setTypeParser(1700, asNumber); // numeric
  pg.types.setTypeParser(1082, asInstant); // date
  pg.types.setTypeParser(1184, asInstant); // timestamptz
  pg.types.setTypeParser(1114, (v) => asInstant(`${v.replace(" ", "T")}Z`)); // timestamp (UTC)
}

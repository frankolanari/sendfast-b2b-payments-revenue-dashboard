/** Local entry point: the dashboard server on Node, configured from env only (cloud-ready rule 1). */
import { serve } from "@hono/node-server";
import pg from "pg";
import { databaseConfig, setTypeParsers, writerConfig } from "./postgres";
import { createApp } from "./query";
import { editingAllowed } from "./targets";

setTypeParsers();
const pool = new pg.Pool(databaseConfig(process.env));
const writer = editingAllowed(process.env)
  ? new pg.Pool(writerConfig(process.env))
  : undefined;
const app = createApp({
  query: (text, values) => pool.query({ text, values, rowMode: "array" }),
  targets: writer && {
    write: (text, values) => writer.query(text, values),
  },
});
const port = Number(process.env.PROXY_PORT ?? 8788);
// This machine only, unless told otherwise: there is no login yet.
const hostname = process.env.PROXY_HOST ?? "127.0.0.1";
serve({ fetch: app.fetch, port, hostname }, () => {
  console.log(`dashboard server on http://localhost:${port} -> Postgres`);
});

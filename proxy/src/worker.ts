/** Cloudflare Workers entry point (Stage 10): the same app, configured from Worker secrets. */
import pg from "pg";
import {
  databaseConfig,
  setTypeParsers,
  writerConfig,
  type Env,
} from "./postgres";
import { createApp } from "./query";
import { editingAllowed } from "./targets";

setTypeParsers();

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    // A Worker may not share a connection between requests: one client per query. Put a pooler
    // (Hyperdrive) in front of the database when deploying.
    const run = async <T>(
      config: pg.ClientConfig,
      work: (client: pg.Client) => Promise<T>,
    ): Promise<T> => {
      const client = new pg.Client(config);
      await client.connect();
      try {
        return await work(client);
      } finally {
        await client.end();
      }
    };
    const app = createApp({
      query: (text, values) =>
        run(databaseConfig(env), (client) =>
          client.query({ text, values, rowMode: "array" }),
        ),
      targets: editingAllowed(env)
        ? {
            write: (text, values) =>
              run(writerConfig(env), (client) => client.query(text, values)),
          }
        : undefined,
    });
    return app.fetch(request);
  },
};

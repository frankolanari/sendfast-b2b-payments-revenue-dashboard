/** Cloudflare Workers entry point (Stage 10): the same app, configured from Worker secrets. */
import pg from "pg";
import { databaseConfig, setTypeParsers, type Env } from "./postgres";
import { createApp } from "./query";

setTypeParsers();

/** Settings and secrets, plus Cloudflare Hyperdrive when it is bound (wrangler.jsonc). */
type WorkerEnv = Env & { HYPERDRIVE?: { connectionString: string } };

export default {
  fetch(request: Request, env: WorkerEnv): Response | Promise<Response> {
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
      allowedOrigins: env.ALLOWED_ORIGINS,
      query: (text, values) =>
        run(
          // Hyperdrive holds the verified, pooled connection to the hosted database; the
          // separate database settings are for a Worker without it.
          env.HYPERDRIVE
            ? { connectionString: env.HYPERDRIVE.connectionString }
            : databaseConfig(env),
          (client) => client.query({ text, values, rowMode: "array" }),
        ),
    });
    return app.fetch(request);
  },
};

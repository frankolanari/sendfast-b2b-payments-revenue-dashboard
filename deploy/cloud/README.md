# Hosted demo (Supabase + Cloudflare)

The live demo answers from a real database, so every filter combination works (several reps, several
sources, filters together), unlike the pre-computed static demo. Synthetic data only
(PLAN.md Section 2A, Stage 10). The Worker is the same Hono app as local (`proxy/src/worker.ts`).

```
Cloudflare Pages (web, VITE_MODE=live)  ──▶  Cloudflare Worker (proxy)  ──SSL──▶  Supabase Postgres
                                                                                  analytics schema,
                                                                                  bi_reader (read-only)
```

## One-time setup (you; secrets stay in your own shell)

1. **Supabase:** create a project (any region near you). From Project Settings, Database, copy the
   _session-mode_ connection string (port 5432) and the host. Do not use the transaction pooler.
2. **Load the marts** (local stack up, `make transform` done):
   `ADMIN_URL='postgresql://postgres...' BI_READER_PASSWORD='choose-one' deploy/cloud/load_analytics.sh`
3. **Worker secrets** (from `proxy/`; each asks for the value, none goes in a file):
   `wrangler secret put DATA_DB_HOST`, `DATA_DB_HOST_PORT` (5432), `DATA_DB_NAME` (postgres),
   `BI_READER_USER` (for a pooler this is `bi_reader.<project-ref>`), `BI_READER_PASSWORD`,
   `DATA_DB_SSLMODE` (`require`), `ALLOWED_ORIGINS` (`https://sendfast-dashboard.pages.dev`)
4. **Deploy the Worker:** `cd proxy && wrangler deploy` (prints its `*.workers.dev` address).
5. **Build and deploy the page** pointing at it:
   `VITE_API_BASE=https://<worker>.workers.dev pnpm --filter @sendfast/web run build:hosted`, then
   deploy `web/dist-hosted` to Pages from an empty directory (see the project notes).

## Notes

- Only the marts are hosted; `bi_reader` can read nothing else and sessions are read-only.
- The Worker allows only the origins in `ALLOWED_ORIGINS`; queries time out after 30 s.
- Rerun step 2 after any `make transform`; the demo shows the data as loaded.
- Anyone can call the Worker, so keep it to cards in the allow-list (it already is) and watch the
  Cloudflare dashboard for unusual traffic. A rate limit rule can be added there if needed.

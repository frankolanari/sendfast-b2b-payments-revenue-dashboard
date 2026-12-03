# {{PROJECT NAME}}: agent rules

{{One line: what the business is, and that the data is synthetic.}}
`PLAN.md` is the source of truth (locked decisions in Section 1, stages in Section 4, gates in Section 4A). `JOURNAL.md` is the build journal. `docs/brief.md` is the approved brief.

## Commands

- `make help`: list every target
- `make up` / `make down`: local data Postgres, all config from `.env`
- `make dev`: dashboard server and web app
- `make lint`: pre-commit on all files. `make secrets`: secret scan over the full history
- `make gate-N`: run gate N and every gate before it. `make gates`: all gates built so far
- `make accuracy`: the accuracy test (below)

Toolchain: {{Python and uv, Node and pnpm, Docker: versions pinned in .python-version, .nvmrc, docker-compose.yml}}.

## Rules

1. Work one stage at a time, in order. Do not start a stage until the previous gate passes locally and in CI. If a gate fails, loop: find the root cause, fix the code, rerun the full gate. After the same failure 3 times with no progress, stop, write `docs/gates/blocked-gate-N.md`, and ask the owner.
   1a. Never weaken a check to pass a gate: no editing tests, answer key, tolerances, contract or thresholds without the owner's approval (logged in `docs/gates/log.md`), and no skips, `xfail`, `|| true` or `continue-on-error`.
   1b. At a gate with a human sign-off, prepare the evidence and stop until the owner approves.
2. Never read, create or reference production credentials. Never connect to any database except the local synthetic one. Never handle a token or secret: anything needing the owner's account is a human step, so write the exact command.
3. Never hand-edit generated files (compiled staging models, the data dictionary, the card registry). Change the source and regenerate.
4. Every metric is computed in a mart. No business logic in React or the dashboard server. Row rules are mart columns; ratios applied after filtering are database functions.
5. Every new card follows the card format and the parameter contract.
6. Any change to the schema contract needs a version bump and a changelog entry.
7. Keep the data deterministic: fixed seed, fixed as-of date `{{AS-OF DATE}}`, never `now()`.
8. Conformance and accuracy output is aggregates only. Never print row values or sample records.
9. When something new breaks, reproduce it in the generator before fixing it.
10. Use design tokens for every colour, font size and spacing value. No hard-coded styles.
11. Follow the cloud-ready rules in `PLAN.md` from the first commit: config from env only, no data in the `public` schema, roles via `deploy/sql/roles.sql`, and a server that runs on both Node and Cloudflare Workers.
12. Keep `JOURNAL.md` as you go: an entry at every gate pass, blocked gate, approved exception, owner decision and surprise. Be honest; failures and dead ends are the most valuable entries. Never edit or delete past entries; add a correction. Tag reusable lessons `#skill` and say what is generic and what is specific.
13. UTC everywhere: generated data, staging, marts, database sessions, the front end and charts. A source that lands local times is converted in staging.
14. **Accuracy test, always.** After any change to data, a model, a query, a metric definition or a figure on a dashboard, run `make accuracy` and do not commit over a failure. It runs the model tests, unit tests, golden checks, the reconciliation between charts and headline figures, and a recalculation of figures from the generator's data without SQL, compared with the dashboard server. A new query or figure gets a recalculation in the same change; report the "NOT CHECKED" list, never hide it.
15. **Design:** apply the decisions in the dashboard-in-a-day skill (`references/dashboard-design.md`) from the first page. Every table sorts; a total is never a row among its parts; each click has one meaning; loading shows skeletons; dark only. Look at every screenshot, and view every page at phone width and on the small CI dataset, before asking for review.

## Workflow

- One branch per stage (`stage-N-<name>`). Merge to `main` only through a PR with green CI. Tag the merge commit `gate-N` and add a line to `docs/gates/log.md`.
- `PLAN.md` and `JOURNAL.md` are owner-facing prose, excluded from the formatter.

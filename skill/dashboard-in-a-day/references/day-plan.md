# The phases

One phase at a time, in order. A phase ends only when its gate command passes locally and in CI, its journal entry is written, and (where marked) the owner has signed off. Gates are cumulative: `make gate-N` runs every earlier gate too. If the same gate fails three times with no progress, stop, write `docs/gates/blocked-gate-N.md` (what failed, what was tried, best guess) and ask the owner.

**What is measured and what is not.** SendFast took eleven days. Stages 0 to 7 (scaffold to a working front end) ran 2026-11-23 to 2026-11-27; the five-page redesign and the owner's review rounds ran 2026-11-27 to 2026-12-03. The target for the next run is a dashboard with correct numbers and the decided design in about a day, mainly by forking instead of rebuilding and by applying the design decisions from the first page. That target has not been measured. Record real times in the new project's journal.

## Where the time goes, and what to pull forward

| Cost last time | Do this instead |
|---|---|
| Owner review rounds on layout, filters, clicks, tables, loading, theme | Apply `dashboard-design.md` from the first page |
| Definitions rewritten when a figure disagreed on screen | Write definitions and the answer key before any SQL |
| The accuracy test arriving late and finding real errors | Run it from the first card |
| History tables and targets added after the pages existed | Ask in the brief what changes over time |
| Metabase built, then removed | Do not use a BI tool in the read path; use committed SQL cards and the server |
| A semantic layer built in six steps after the fact | Defer it; add it only once metric definitions multiply |

## P0. Brief and plan (no gate)

Intake (`intake.md`), approved brief, then `PLAN.md` with the reference's section headings (locked decisions, architecture, repo layout, stages, gates, CI, risks, definition of done, agent rules, journal). Ask for a critical review of the plan and fix what it finds. Settle early: the repo is public (branch protection on a free account needs it, so "merge only on green CI" is a rule and not a promise), tool versions are pinned and checked against the vendors, not memory.

## P1. Scaffold (G0)

Fork per `architecture.md`; rename; copy `templates/CLAUDE.md`; start `JOURNAL.md`. Local database up, pre-commit, secret scan, CI skeleton. Gate: containers healthy, pre-commit clean, no secrets. Read the output, not just the exit code: the first pass in SendFast was a false pass.

## P2. Contract and hub (G1, G2)

The schema contract (tables, enums, version and changelog, generated data dictionary, a validator). One readable map file per messy source and a compiler that turns it into staging models, with a model that reports any unmapped value (which value, which column, how many rows). Gate: contract validates; a broken map is rejected by negative tests; compile is idempotent. **Owner signs off** on the canonical tables and on the map being readable.

## P3. The invented world (G3)

Generator with seeded, independent random streams; a company with a past (growth, seasonality, churn timing) so charts look real; planted stories; raw tables emitted in each source's own shape; **the answer key**, computed in plain code from the world and written before any SQL; raw-only detectors that find each story; a determinism hash of the exact bytes loaded; a full run under five minutes. Gate: invariants, determinism, each story detectable on several seeds. **Owner signs off** after looking at five quick profile charts ("does it look real?"). Do not tune a story to one seed.

## P4. Marts, dictionary, golden numbers (G4, G5)

Staging to intermediate to marts in dbt, with tests derived from the contract. A metric dictionary (`metrics/metrics.yml`) whose definitions are word for word the answer key's. Golden check: each metric's query filters and aggregates mart columns only, then is compared with the key within tolerances fixed beforehand (1e-6 for ratios, one cent for money, exact for counts). Gate: `dbt build` with zero failures; every dictionary metric matches. Run the key under each candidate definition before touching SQL if a few entities are off.

## P5. Cards, server and permissions (G6)

Every dashboard query is a SQL file in `queries/cards` with a header (name, collection, params, description), generated into the server bundle (`make card-registry`). The server runs only committed queries as a role that can only read the marts. Gate: that role cannot write or read anything else (prove the check can fail); three-way golden check (key, marts, dashboard server); every query under 2 seconds; the card registry is current. Turn JIT off for the dashboard connection.

## P6. Pages (G7)

Build the first page end to end on the filter and card patterns before converting any other. Order pages by the owner's story. Run the accuracy test (`data-and-accuracy.md`) from the first card. Gate: typecheck, lint, unit tests, build; the server on the Workers runtime gives the golden answers; browser tests on every page with no console errors; accessibility at least 90 (SendFast reached 100); a phone-width check; the same tests on the small CI dataset. **Owner signs off** on design, and that every planted story is visible.

## P7. Publish

Static snapshot of every card for every preset, built from the data, deployed to a free static host. The page says the data is synthetic. Wrangler 4 needs `--force` once to create a Pages project (see `pitfalls.md`). Automatic deploys need a token the owner creates and stores; write the exact commands, do not store it yourself.

## Deferred on purpose (add when the brief needs them)

Swap rehearsal against a second source and the conformance suite; the dbt semantic layer; the live cloud setup (managed Postgres, server as a Worker); login and any write path.

## Each phase, the same ritual

Branch `stage-N-name`; build; run the full gate; journal entry; PR; CI green; merge; tag `gate-N`; one line in `docs/gates/log.md` with the commit and any approved exceptions. After any change to data, a model, a query, a metric or a figure: `make accuracy`, and never commit over a failure.

# Architecture, and what to keep, adapt or replace

## How it fits together

```
invented world (generator, seeded, UTC)
   |-- raw tables in each source's own shape --> raw_* schemas
   '-- answer key (plain code, independent of SQL) --> generator/answer_keys/*.json
raw_* --> staging (compiled from one map file per messy source; contract-checked)
      --> intermediate --> marts (all metric logic, row rules as columns)
marts --> queries/cards/*.sql  (committed; run as bi_reader: marts only, read only)
      --> make card-registry --> allow-list + server SQL (web/src/api/cards.generated.ts, proxy/src/sql.generated.ts)
      --> proxy/ (Hono: Node locally, Cloudflare Worker later) --> web/ (React, Vite, Tailwind, TanStack Query)
cards x presets --> static snapshot (web/public/snapshot) --> Cloudflare Pages demo
```

Checks that tie it together: `contract_check` (contract), `golden_check` (answer key vs marts vs server), `accuracy*.py` (figures recalculated without SQL, and compared with the dbt semantic layer), `dashboard_checks` (read-only role, query timing, serving for tests), Vitest, Playwright on a static snapshot, Lighthouse. Roles: `transformer` (builds), `bi_reader` (marts only, read only), `conformance` (aggregate checks). Roles are created by `deploy/sql/roles.sql`, never by hand.

## Verdicts

**KEEP** = copy as is, then rename. **ADAPT** = copy, change the named parts. **REPLACE** = write for the new domain, keeping the format. Classification of the web files was measured by counting domain vocabulary and imports; confirm when copying.

### Root and tooling

| Path | Verdict | Note |
|---|---|---|
| `docker-compose.yml`, `pyproject.toml`, `uv.lock`, `package.json`, `pnpm-*`, `.nvmrc`, `.python-version`, `.pre-commit-config.yaml`, `.sqlfluff`, `.prettierignore`, `eslint.config.js`, `.env*.example` | KEEP | Rename the project; keep pins |
| `Makefile` | ADAPT | Gate targets and `make accuracy` are generic; fix the data scale and card names |
| `.github/workflows/ci.yml` | ADAPT | Job names must match branch protection; small scale is 0.1 |
| `.github/workflows/deploy.yml` | KEEP | Needs the owner's two secrets (token limited to Pages edit, account id) |
| `CLAUDE.md` | REPLACE | From `templates/CLAUDE.md` |
| `PLAN.md`, `JOURNAL.md`, `docs/` | REPLACE | New content, same headings; `docs/gates/log.md` format kept |

### Data layer

| Path | Verdict | Note |
|---|---|---|
| `contract/schema_contract.yml` | REPLACE | Keep the format; version and changelog rule apply |
| `scripts/contract_check.py`, `contract/CHANGELOG.md` format | KEEP | |
| `mappings/<source>.yml` | REPLACE | One per messy source; `scripts/compile_mappings.py` is KEEP |
| `dbt/models/staging/<source>/*` | generated | Never hand-edit; change the map and recompile |
| `generator/src/<name>_gen/` | REPLACE | Keep the shape: world, raw emitter, answer key, story detectors. Seeded independent streams |
| `generator/config.yml`, `generator/tests` | REPLACE | Planted stories and invariants live here |
| `dbt/dbt_project.yml` | ADAPT | As-of date, window start, first quarter, thresholds |
| `dbt/macros/` | KEEP / ADAPT | `as_of_date`, `utc_date`, `month_of`, `quarter_of` generic; domain macros replaced; DB functions for ratios in `metric_functions.sql` |
| `dbt/models/intermediate`, `dbt/models/marts`, `dbt/tests` | REPLACE | Keep the habits: row rules as columns, tests per mart, `dim_date`/`dim_*` shape |
| `metrics/metrics.yml` | REPLACE | Format kept; every metric needs `golden` block and answer-key value |
| `deploy/sql/roles.sql` | KEEP | Roles and grants; drop schemas the project does not use |

### Query layer and checks

| Path | Verdict | Note |
|---|---|---|
| `queries/cards/*.sql`, `queries/collections.yml`, `queries/parameters.yml` | REPLACE / ADAPT | Header format kept (name, collection, display, params, required, description); `parameters.yml` filter keys adapt |
| `scripts/card_content.py`, `export_card_registry.py`, `export_snapshot.py`, `dashboard_checks.py`, `golden_check.py`, `semantic_check.py`, `overview_check.py` | KEEP | `export_snapshot.py` has filter names and periods to adapt |
| `scripts/accuracy*.py` | ADAPT | The `Audit`, `rows()`, coverage listing and period/filter loops are the framework (KEEP); the `Truth` class and per-card checks are the domain (REPLACE) |
| `scripts/tests/`, `generator/answer_keys/` | ADAPT / generated | |
| `proxy/` | KEEP | Domain-free; update `LIST_LIMITS` card names; connection options include `jit=off` |

### Web

| Path | Verdict | Note |
|---|---|---|
| `web/src/components/ui/charts/` (the chart kit, 775 files, MIT, a port of bklit-ui onto TanStack Charts; see its `NOTICE`) | KEEP | No install needed in a fork. Contains maps (see `dashboard-design.md`) |
| `web/src/design/` (tokens, dark theme) | KEEP | All colour, type and spacing come from tokens |
| `web/src/state/filters.ts` | ADAPT | Filter keys and URL state; multi-value support is generic |
| `web/src/components/` `Avatar, ChartFilter, Field, FilterBar, FocusCard, GroupBy, MultiSelect, PeriodPicker, Section, Skeleton, SortHeader` | KEEP | `FilterFields` and `AccountLink` ADAPT |
| `web/src/lib/` `format, period, table, utils, multiSelect, skeleton, cohort` | KEEP | `groups, goalBar, funnelDeals, cohortAccounts` ADAPT or REPLACE |
| `web/src/charts/` `ChartCard, DataTable, KpiTile, StatTile, GoalCard, NotchedBar, ListDialog, TooltipBody, TrendLine, BarBreakdown, Waterfall, RateMatrix, Funnel, CohortHeatmap, StatusBar, useWidth` | KEEP | Generic cards and charts |
| `web/src/charts/` `Sankey, flows, stages, dealColumns, VelocityTable, CoverageBar, CumulativeChart, ForecastChart` | ADAPT | Generic shape, domain labels |
| `web/src/charts/` `QuarterForecast, QuarterLists, ForecastDeals, ForecastRecord, CompositionBar, StageChances, RateDeals, StageDeals, RepBook, RepScorecard, SalesVelocityCard, TargetColumns, CohortAccounts` | REPLACE | Sales-specific; keep as examples of "show the working" and "open into records" |
| `web/src/insights/` | REPLACE | `common.ts` KEEP |
| `web/src/pages/` | REPLACE | One file per page |
| `web/e2e/pages.spec.ts` | ADAPT | Keep the helpers (`settled`, `watchConsole`) and the generic tests (no sideways scroll, no console errors, sorting, loading, filters) |

## Dependencies the owner handles

Chart-library installs that need a personal account (the shadcn.io install command carries the holder's token) are a human step done once; after that the code is ordinary source in the repo, so a fork needs nothing. Cloudflare and GitHub secrets are likewise the owner's.

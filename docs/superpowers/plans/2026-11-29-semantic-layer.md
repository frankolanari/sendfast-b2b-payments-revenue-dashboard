# dbt semantic layer: handoff plan

Status, 2026-11-29: **steps 1 to 4 done** (step 3 for the Overview's
dictionary metrics, with `make semantic-check`). Step 5 done
(`scripts/accuracy_semantic.py`, part of `make accuracy`). Step 6 done (gate 6 and CI;
rehearsed locally, not yet run on GitHub). **The plan is complete.** For step 5: a simple metric with no rows
returns blank (the card shows 0). Targets are no longer rounded before dividing (2026-11-30).
Decision: `docs/proposals/2026-11-29-semantic-layer.md`. Approved by the owner. Read CLAUDE.md (rules 4, 6, 15),
`PLAN.md` D7, `docs/gates/log.md` and the latest `JOURNAL.md` entries first.

**Goal:** each metric is defined once, in dbt, and the accuracy test proves every dashboard figure
agrees with that definition as well as with the independent recalculation.

**Approved approach:** dbt's semantic layer (MetricFlow, run locally with dbt Core); move
calculations now repeated inside dashboard queries into the database models; the accuracy test
compares dashboard figures with semantic layer queries.

## Where things stand

- `make accuracy` runs dbt tests, unit tests, golden checks, chart reconciliation and
  `scripts/accuracy*.py`, which recalculates every query's main figures without SQL (88,036 figures
  at scale 1.0; none unchecked). Keep it passing at every step; it is the safety net for the move.
- `metrics/metrics.yml` holds 28 metric definitions with answer keys. It stays the owner-facing
  dictionary unless the owner decides otherwise.

## Steps

1. Check which `dbt-metricflow` version works with the pinned dbt Core (`uv add --dev`), with a
   one-metric spike (`won_usd`) queried through `mf`. **Stop and report** if it doesn't.
2. Propose to the owner, before building: how `metrics.yml` and the dbt metric files relate (one
   generated from the other, or checked equal), and the update to `PLAN.md` D7.
3. Time spine, semantic models over the marts, metrics. Start with the Overview's figures.
4. Move duplicated calculations from `queries/cards` into marts. Known: ratios, basis windows,
   velocity and coverage are computed both in queries and in marts.
5. Accuracy test: for each defined metric, compare card values with semantic layer queries across
   the periods and filters already used. Print which figures have no definition.
6. Add to gate 6 / CI. CI timing: the accuracy recalculation takes about 40 s locally.

## Rules that apply

- Changing an existing golden value, test, tolerance or check needs the owner's approval. Adding
  metric names to `metrics.yml` changes the exact metric list test: ask first.
- No screen should change as a side effect.

## Open decisions (asked 2026-11-29, unanswered)

- Count a revenue "move" only from one cent upward? 276 of 2,033 moves in the last 12 months are
  smaller.
- Revenue and take rate use whole months whatever days are picked: say so on those charts?
- Do the written findings go from the remaining cards and pages (owner pushback, 2026-11-27)?

## Rest of Stage 7B

Team page and target setting; Pipeline, Revenue and Account health changes; per-chart filters
there; PGlite for target editing in the demo; `gate-7b`; CI; owner design sign-off.

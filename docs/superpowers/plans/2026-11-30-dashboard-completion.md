# Stage 7B: finish the dashboard

Owner, 2026-11-30: "complete everything ... till all the dashboard is complete. Then we are going to
do review again. Remember to audit each time you build. Check against the semantic layer and the
models." Spec: `docs/proposals/2026-11-27-stage-7b-screens.md` (screens, filters),
`docs/proposals/2026-11-27-dashboard-v2.md` (pages, definitions), `docs/gates/log.md` (approvals).

Out of scope: deployment, PGlite target editing in the static demo, `gate-7b` tag, push.

## Rules for every task

- Test first. Metrics come from marts and queries, never computed in React.
- **Audit before commit:** `make accuracy` (dbt tests, golden, recalculation, semantic layer),
  `make web-check`, `make snapshot e2e`. A dictionary metric the task puts on a page gets a dbt
  definition (wording from `metrics.yml`) and a comparison in `scripts/accuracy_semantic.py`, where
  MetricFlow can express it; where it can't, say why.
- Browser checks follow the approved layout (2026-11-27 approval). No check is removed; group-by and
  focus stay on Source performance.
- Sentence findings become labelled figures (2026-11-30 approval). Their sentence tests are replaced
  by tests of the figures; the fairness rules (minimum sample, nothing to flag) stay tested.
- Journal entry per task. Commit per task.

## Tasks

1. **Team page** (`/team`): rep scorecard by team; target setting (local only, read-only in the
   demo); open pipeline by rep and sales velocity moved here. Chart filters.
2. **Pipeline:** movement, slippage, stage by close month; Source performance (outcomes + win rate
   on deals closed in the period); remove win rate and sales cycle figures; labelled figures; chart
   filters. dbt: pipeline created, lead conversion, slippage, movement.
3. **Account health:** at-risk and concentration first, payments below; labelled figures; chart
   filters. dbt: failure rate, dispute and return rate.
4. **Revenue & retention:** true-up note; labelled figures; chart filters. dbt: net revenue,
   payment volume, take rate, platform MRR.
5. **Account 360:** labelled figures; chart filters.
6. **Final audit and review pack:** `make gate-7`; small data size on a temporary database; every
   page screenshotted and looked at; list of what is checked by what, for the owner's review.

## Ledger

(One line per finished task: commit, checks, rulings.)

- Task 1 done. Ruling: velocity takes `basis_days` (consistency on one page; test change approved
  by the owner). Ruling: dbt has no sales velocity metric: it mixes today's open count with
  period-bounded drivers, which one MetricFlow query can't express; its win rate and cycle are
  compared instead. Audit: accuracy, web, e2e, Lighthouse (6 pages), query time.
- Task 2 done. Ruling: Source performance keeps all group-by choices (opens on lead source) and takes
  its win rate from the velocity query, so it follows the dictionary (closed in the period).
- Task 3 done. Ruling: no dbt metric for top-10 concentration (rank then sum).
- Task 4 done. Ruling: no dbt metric for NRR, GRR or logo churn (offset cohort comparisons).
- Task 5 done. Ruling: Account 360's timeline, profile and deals take no filter (all-time facts);
  headline tiles on any page keep following the page filter only (the brief says charts).
- Task 6 done. `make gate-7` on a temporary database at full scale (the main one was in use), CI
  steps at 0.1, target checks, Lighthouse, phone width (fixed Account 360). Final review:
  self-review only; no review agent was used.

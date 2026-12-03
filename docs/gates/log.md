# Gate log

One line per gate pass (PLAN.md Section 4A). Approved exceptions are listed with their reason.

| Gate | Date       | Commit    | Exceptions                                                               |
| ---- | ---------- | --------- | ------------------------------------------------------------------------ |
| G0   | 2026-11-23 | `88a4465` | none                                                                     |
| G1   | 2026-11-23 | `41231ce` | none                                                                     |
| G2   | 2026-11-23 | `b4fa09d` | none                                                                     |
| G3   | 2026-11-24 | `4afeb25` | none (test change withdrawn, see below)                                  |
| G4   | 2026-11-24 | `e6b3787` | contract 2.0.0; three version-relative tests (approved, see below)       |
| G5   | 2026-11-24 | `8526e8f` | answer key: activation and lead-source definitions (approved, see below) |
| G6   | 2026-11-24 | `c7a081b` | none (owner sign-off: cross-filter screenshots in docs/evidence/gate-6)  |
| G7   | 2026-11-27 | `b625fd0` | none beyond the approved check replacements (see below)                  |
| G7B  | 2026-12-03 | `adf0128` | owner-approved check changes (see the 2026-12-02 and 2026-12-03 entries) |

## Exceptions

_Withdrawn 2026-11-24: the owner set UTC everywhere (PLAN.md D15), the HubSpot map went back to
`UTC`, and the test below was restored to its original wording. No test change stands._

- **2026-11-24, Stage 3:** `scripts/tests/test_compile_mappings.py::test_timestamps_are_converted_from_map_timezone`
  changed. It asserted the HubSpot map's old timezone (`UTC`); the map deliberately moved to
  `America/New_York`. The test now reads the timezone from the map and also checks that a different
  timezone changes the SQL: stricter, not weaker. Needs the owner's approval under rule 1a.

- **2026-11-24, Stage 4 (APPROVED by the owner 2026-11-24):** three tests pinned contract version numbers that
  the 2.0.0 contract bump moved: `test_rejects_newer_or_other_major_contract_version`,
  `test_change_with_bump_is_accepted`, `test_version_going_backwards_is_rejected`. Each now computes
  its versions relative to the current contract (same intent; the first now checks both a newer
  and an older major). The checker code is unchanged. Approved by the owner on 2026-11-24 (rule 1a).

- **2026-11-24, Stage 4 (APPROVED by the owner 2026-11-24):** schema contract 2.0.0 (breaking): per-account
  pricing is keyed by the billing customer (Stripe customer id), not the CRM account, so the ~2% of
  customers with no CRM match still have pricing and usage revenue. Changelog entry in
  `contract/CHANGELOG.md`. Approved by the owner on 2026-11-24 (rule 1a).

- **2026-11-24, Stage 5 (APPROVED by the owner 2026-11-24):** answer key definitions changed for
  `activation_days` and `net_revenue_12m_per_account_by_lead_source`. The key used the generator's
  hidden truth for the 7 customers (2%) that can't be matched from CRM to billing; the warehouse
  can't know their won date or lead source. Now activation excludes them, and lead source counts
  them as `unknown` (revenue kept), matching `dim_accounts`. Full-scale values moved (activation
  22.0 -> 22.5 days over 118 accounts; inbound, partner and unknown medians); scale 0.1 values are
  unchanged. The marts and the SQL were not changed to fit. Approved by the owner on 2026-11-24
  (rule 1a).

## 2026-11-27 · Owner approval: Metabase removed, checks replaced (rule 1a)

The owner approved, from a table shown in the session:

- Three-way golden check: the third source becomes the dashboard server (same dashboard metrics).
- Proxy view-only key check -> `bi_reader` cannot write or read outside the marts.
- Query rules and their tests kept; proxy and parameter tests rewritten for the new server; the
  static demo export reads the new server; browser and accessibility checks unchanged.
- New: every dashboard query answers within 2 seconds.
- Removed as no longer applicable: Metabase rebuild time and rerun-changes-nothing checks;
  dashboard, layout, cross-filter, drill-link and measure tests. The G6 owner sign-off on
  Metabase cross-filtering is covered by the Stage 7 design sign-off.
- Before gate 7 passes, the server must run on Cloudflare Workers as well as Node.

## 2026-11-27 · Gate 7: owner sign-off and merge rules

- The owner approved the design and planted stories (docs/evidence/gate-7/). The note that
  October's true-up is not yet billed moves to Stage 7B.
- The owner approved the required checks on `main`: `metabase` replaced by `dashboard`, and `web`
  and `e2e` added.

## 2026-11-27 · Owner approval: two tests extended for Stage 7B (rule 1a)

- `test_real_contract_has_every_plan_table`: the exact table list gains the deal history and sales
  target tables.
- `test_answer_key_has_every_golden_metric`: the exact metric list gains the 9 sales metrics.

Both stay exact-match; nothing is removed or loosened. Applied.

## 2026-11-27 · Owner approval: unsupported-table test (rule 1a)

`test_unsupported_optional_table_compiles_typed_and_empty` now also marks `opportunity_history`
unsupported, because it reads the same raw table as stage history. Its assertions are unchanged.

## 2026-11-27 · Owner approval: page checks follow the Stage 7B layout (rule 1a)

The browser (Playwright) and accessibility (Lighthouse) checks may be updated for the new layout:
Overview and Team added, chart lists following the moved and merged charts. **No current check is
removed**: the group-by and focus controls stay on Source performance.

## 2026-11-29 · Owner instruction: the accuracy test is a standing check

Gate 6 now also runs `overview-check` and `accuracy-figures`, and CI runs both. This adds checks;
none is removed or loosened. `make accuracy` runs the whole audit (CLAUDE.md rule 15).

## 2026-11-29 · Owner approval: static demo periods test (rule 1a); dbt semantic layer

- `test_periods_match_the_front_end` now reads the date presets from `web/src/lib/period.ts` and the
  demo's period list from `PeriodPicker.tsx`, and still requires an exact match with the exporter
  (now including the current and last quarter and October). No other test in the file changed.
- Overview added to the browser and accessibility checks (approved 2026-11-27).
- The owner approved building a dbt semantic layer (plan:
  `docs/superpowers/plans/2026-11-29-semantic-layer.md`). Not started.

## 2026-11-29 · Owner delegation: dictionary and semantic layer relationship; D7 amended

The owner approved moving `won_usd` to the deal-level mart and said "we have full authority on
this" for step 2. Under that delegation: `metrics.yml` and the dbt metric files stay hand-written
and are checked equal; `PLAN.md` D7 is amended to say so
(`docs/proposals/2026-11-29-semantic-layer.md`). The owner had not read the proposal when it was
adopted. No test, tolerance, golden value or check changed.

## 2026-11-30 · Owner approval: one-cent revenue moves (rule 1a), month labels, findings, dictionary

The owner approved all recommendations ("All yes"):

1. A revenue move counts toward the account count only from one cent upward; its amount stays in
   the totals. **Changes the accuracy test's bridge rule** (`scripts/accuracy_revenue.py`), which
   counted any change. No tolerance or golden value changes.
2. Revenue and take rate charts say "Whole months".
3. Sentence findings on the remaining cards and pages are replaced with labelled figures, with the
   Pipeline, Revenue and Account health changes later in Stage 7B.
4. Semantic layer: `metrics.yml` keeps the monthly table for Won; "golden quarter" wording stays
   until after step 5; open pipeline and target amount are supporting dbt metrics.

## 2026-11-30 · Owner approval: unrounded targets in ratios (rule 1a); volume note

1. The dashboard divides by the unrounded target and rounds to cents for display only. **Changes
   the accuracy test's expected target** (`scripts/accuracy.py`), which rounded it to cents first.
   No tolerance or golden value changes.
2. Payment volume stays by day; the take rate note says its volume covers whole months.

## 2026-11-30 · Semantic layer step 6: checks added to gate 6 and CI

On the owner's "go". Gate 6 and the CI dashboard job now also run `semantic-check` and
`accuracy-semantic` (`PLAN.md` G6 updated). This adds checks; none is removed or loosened. Not a
gate pass: Stage 7B is unfinished and nothing was tagged.

## 2026-11-30 · Owner approval: velocity follows the day basis (rule 1a)

Sales velocity now accepts `basis_days`, like the scorecard beside it on Team. The owner approved
adding `basis_days` to the one expected parameter list in `web/src/state/filters.test.ts`. The
accuracy test gained recalculations on 90 and 30 days; no check was loosened.

## 2026-11-30 · Dashboard completion: tests replaced and added

Under the 2026-11-30 approval (findings become labelled figures), the sentence tests in
`web/src/insights/insights.test.ts` and `risk.test.ts` were removed with the code they tested; their
fairness cases are re-written against the figures in `figures.test.ts`. Browser checks follow the
2026-11-27 layout approval (Pipeline and Team chart lists; the group-by test now names Source
performance). Added: Team, target and phone-width browser checks, and more accuracy and semantic
comparisons. No tolerance or golden value changed. Stage 7B is not tagged: design sign-off is open.

## 2026-11-30 · Owner decision: simple filter bar and a focus window (rule 1a)

The owner asked for simpler filters and for each card's filter and data to appear only in a window
opened from the card, with nothing chosen there kept on closing, and approved option A ("go"). This
replaces the 2026-11-27 rule that a chart keeps its own filter on the page.

Test changes that follow: the per-chart URL tests in `web/src/state/charts.test.ts` are replaced by
tests of the window's temporary filter; two browser tests now open the card or the Filters popover
before the same checks. Four browser checks were added. No data check changed.

## 2026-11-30 · Owner decision: page order; Overview renamed Forecast (rule 1a)

Order: Pipeline & funnel, Forecast, Revenue & retention, Team, Account health & risk, Account 360.
The dashboard opens on Pipeline; `/overview` leads to `/forecast`. Approved with "go". Test changes
that follow: browser and accessibility page lists use the new path and order, and the default-period
test expects `/forecast`, with the bare address on Pipeline's 12 months. Replaces the page order of
the 2026-11-27 layout. Two browser checks added.

## 2026-12-01 · Owner decision: explicit expand; no chart click filters the page (rule 1a)

Owner: cards zoom only from the expand button; clicks inside a chart explore that chart; no chart
click filters the page ("I agree"). One browser test now opens a card with the button and checks
that clicking the card opens nothing. Added browser checks for the section order, Source
performance and the no-page-filter rule. No data check changed.

## 2026-12-01 · Owner decision: deal warnings move to the risk page (rule 1a)

Approved with "go": past-due and moved-date deals move from Forecast to a "Who to act on" list on
the risk page, renamed Account & deal risk; Top deals closing and reps below target leave the
screens. Browser checks follow: the two pages' card lists, the menu name, and one new check. The
queries `top_deals` and `reps_below_target` stay and are still checked.

## 2026-12-01 · Owner decision: "Weighted forecast", and its working shown (rule 1a)

Approved with "go". The metric forecast_usd is labelled "Weighted forecast" in the dictionary and
the semantic layer; its definition and the answer key are unchanged. Existing checks changed to
the new wording only: two headline unit tests, two card names in the browser check, and the
composition browser check, which now picks its row from the step 2 table because the card has a
second table. The semantic layer gains sales velocity and forecast accuracy as defined in the
dictionary; coverage needed (1 / win rate) is a supporting dbt metric, not in the dictionary,
because a dictionary entry needs an answer key value. No tolerance or expected value changed.

## 2026-12-01 · Owner decision: the quarter-end forecast (rule 1a)

Approved with "implement the fairer forecast" (docs/proposals/2026-12-01-quarter-end-forecast.md).
A new dictionary metric, quarter_end_forecast_usd, is added with its answer key value, computed by
the generator in plain Python (answer_key_sales.quarter_forecast); both answer keys gain only this
entry. The forecast accuracy browser check now expects two Accuracy columns (one per method)
instead of one; this is stricter, not looser. No existing tolerance, expected value or test was
removed or loosened.

## 2026-12-01 · Owner decision: the funnel ends with transacting (rule 1a)

Asked by the owner: activation (the account transacting after the win) as the funnel's last step,
time in stage on the funnel's tooltip, and won deals followed on to transacting on Source
performance. Two unit tests of the funnel lists change with the behaviour they describe: the Won
list now opens on "Not yet transacting" with "All won" beside it (was one "Won" list), and a won
lead's status reads "Transacting" or "Not yet transacting" (was "Won"). New checks are added for
every new figure; no tolerance or expected value changed.

## 2026-12-02 · Owner decision: cohort retention before the revenue bridge (rule 1a)

The owner moved Cohort retention up to follow Monthly net revenue, swapping places with Revenue
bridge. The browser check that lists the Revenue page's cards in order changes with it; nothing
else in it changes.

## 2026-12-02 · Owner decision: Team page without target setting (rule 1a)

The owner dropped "Set targets" as needless complexity: targets stay as the generated (dummy)
values. Removed with it: the target editor, its helpers and their 13 unit tests, and the browser
check that the demo shows targets without a save button. The server's target query and save
endpoint are left in place, unused by the page. Sales velocity moves to Pipeline & funnel, and the
per-page card lists in the browser checks follow both moves. New checks: the rep pop-up (browser)
and every rep's account list, recalculated from the generator.

## 2026-12-02 · Owner decision: targets are fixed, editing removed entirely (rule 1a)

"We're just using fixed targets, and that's the end of it." Targets are the CRM's seeded targets.
Removed: the edit layer in fct_sales_targets (and int_target_basis, the growth and rounding
settings), the app.sales_targets table and the target_writer role (dropped by
deploy/sql/roles.sql, which also clears the two edits made earlier), the server's /api/targets
routes, the target_settings query, and the checks that tested editing: targets_check.py, the
writer permission check, 28 server unit tests, and the generator test that dbt's default-target
rule matched the generator's (dbt no longer has that rule). The recalculation now expects the seeded
target everywhere. No check of a remaining figure was loosened.

## 2026-12-02 · Owner decision: every table sorts (rule 1a)

Asked by the owner. The browser check "a chart click never filters the page" counted every button
in the corridor-by-rail table; it now counts the buttons in the table's rows, since sort buttons
in the heading don't filter anything. Its intent is unchanged.

## 2026-12-02 · Owner decision: filters take several values (rule 1a)

Asked by the owner: segment, lead source, rep and corridor take several values, with All. Every
card query now reads a filter as a list; the server checks each value. The browser check for
filters in the static demo drives the new checklist instead of a drop-down, and now also checks
that the demo keeps one value at a time. The recalculation and the semantic-layer comparison
gain multi-value cases (two segments, two lead sources, two reps, two corridors).

## 2026-12-03 · Test change approved by the owner: the Risk page search check (rule 1a)

CI runs the browser tests on the small (0.1) data, and the check "the risk page lists customers and
deals to act on" failed there. It searched for one named rep ("Efe Adeyemi") and expected fewer
rows than before, which only holds when the deals belong to several reps; on the small data all 3
deals at risk are that rep's. The check now takes a company and an owner from the table itself,
searches for each, and requires at least one row, no more than the list, and every remaining row to
contain the term; then that nonsense text finds nothing, and clearing the box restores the whole
list. It is stricter, not looser, and holds on any data. Nothing else in the checks changed. The
owner approved this change on 2026-12-03 and the pull request was merged.

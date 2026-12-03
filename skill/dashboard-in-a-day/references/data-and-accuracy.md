# Data truth and the accuracy test

Dates in brackets point to `JOURNAL.md` entries in the reference repo.

## The invented world

- **Truth before SQL.** The generator builds the world, emits raw tables in each source's shape, and computes an answer key in plain code that never reads the SQL. Definitions are fixed first, so the SQL must match the definition and not the other way round. Two independent implementations agreeing is the point (the first nine metrics matched the key before any golden check existed) [2026-11-24].
- **Give the company a past.** Flat random data looks fake; the first profile charts did. Add growth, seasonality, churn timing, power-law volume. The chart answers "does it look real?" before the owner has to [2026-11-24].
- **Planted stories survive a re-roll.** Test each story across seeds. Thresholds are set before results and never moved; tuning a story to one seed is cheating [2026-11-24]. Detectors read raw tables only.
- **Determinism.** Seeded independent random streams per concern, a fixed as-of date, UTC everywhere (decision D15), a hash of the exact bytes loaded. Before changing a generator, fingerprint the raw tables so you can prove what changed [2026-11-27].
- **What can the business actually know?** An answer key from ground truth can expect knowledge no warehouse has (unmatched customers have no won date). Fix this in the definition, never with a tolerance wide enough to hide three accounts [2026-11-24].
- **History tables must end at the current state.** Check that a change history reconciles with the live row before building slippage or movement on it [2026-11-27].

## Contract, hub, identity

- The schema contract carries a version and changelog; any change to it is bumped and logged. The data dictionary is generated, never edited.
- One readable map per messy source; value mapping (not column renaming) is where vendors differ. A model reports unmapped values with column and row counts before anything reaches a page [2026-11-23].
- Prices and rates are tables with effective dates, or a renegotiation silently rewrites last year [2026-11-23].
- Key revenue off the system that knows who pays; the CRM only adds context [2026-11-24].

## Definitions live once

- Every metric is computed in a mart. Row rules (exclusions, flags, "is clean", "is past due") are mart **columns**; ratios applied after filtering are **database functions**; a source scan test fails if a rule is re-written elsewhere [2026-11-30].
- `metrics/metrics.yml` (meaning, golden query, expected value) and the dbt semantic layer (how it is calculated) are checked equal rather than generated from each other. A definition cannot change in one place only [2026-11-29].
- The dictionary's definitions are word for word the answer key's.
- A card query only filters and aggregates mart columns. If a card needs a rule, move the rule into the mart [2026-11-24].
- Round at the edge of the output, never before arithmetic. Set a materiality floor for counts of changes so cent-sized moves are not reported as activity [2026-11-30].

## Time traps

- **Left censoring.** Any metric measured from a first event is wrong for entities that began before the data window; null it [2026-11-24].
- **Right censoring.** "Months since X" is incomplete near the as-of date; flag complete cells in the mart and never render incomplete ones as values [2026-11-25].
- A semantic model must sit at the finest grain the screen filters by, or a day range is silently answered at month grain [2026-11-29].
- Windowed and basis-dependent ratios (win rate, cycle, deal size) must say which days and how many records they rest on [2026-11-27].

## The accuracy test

Run `make accuracy` after any change to data, a model, a query, a metric definition or a figure, and never commit over a failure. In order: build and test the models, check the dictionary against the semantic layer, run unit tests, the golden three-way check, the overview reconciliation, the **recalculation**, and the **semantic comparison**.

- **Recalculation.** `scripts/accuracy*.py` rebuilds the truth from the generator's tables in plain Python (no SQL) and compares it with what the dashboard server returns, as the browser would receive it. It tries many periods and many filters (including multi-value ones), compares money to a cent and ratios to 1e-6, and prints figures, never row values (rule 8).
- **Every new query or figure gets a recalculation in the same change.** Write the check first and watch it fail. The 206,224 figures and 44,116 semantic comparisons in the finished project grew card by card.
- **What is not covered is printed every run** (`NOT CHECKED against an independent source: N cards`); never hide it. Require every defined metric to be compared; break a definition on purpose to prove the check can fail [2026-11-29, 2026-11-30].
- **Reconcile across the screen,** not just each figure with its source: two figures with one name on different pages, a chart with the headline it breaks down, merged charts with different populations. The audit that compared each page with its own definition could not see that two pages used the same label for different sums [2026-12-01, 2026-11-30].
- **Test additivity.** A multi-value filter is right if the parts sum to the union (SMB + Enterprise = both) [2026-12-02].
- **Two scales.** The small CI dataset hides cohort-level bugs and exposes layout and data-dependent test bugs; the full-scale local run is the real gate. Reproduce a CI-only failure by downloading CI's snapshot artifact and running the tests against it [2026-11-24, 2026-12-02].
- **Steady data.** An accuracy test against a database someone is editing compares two moments [2026-11-30].
- **Prove a permission check can fail** by trying to misuse the role. Give each write path its own role; better, remove write paths the audience does not need [2026-11-24, 2026-12-02].
- **Performance is a check.** Every query answers within 2 seconds, and the limit is never raised to pass. A slow short query: read the plan's JIT line before tuning SQL; turn JIT off at the connection [2026-12-02].

## Forecasts and weighted figures

- Backtest before showing. A stage-weighted forecast measured "ever won" and ran high in every quarter; the fix used "won within the quarter" rates measured at the same point in past quarters, plus a term for what is not yet in the pipeline, chosen by out-of-sample backtest [2026-12-01].
- Show base x rate = result, the sample behind each rate, and the records that add up to it. Publish the forecast with its track record. Keep negative accuracy visible with "ran high" or "ran low".

## Removing a layer

List every check it carried and say what replaces each before deleting. Check a new check can fail. When Metabase left, three golden-check tests were nearly dropped with it [2026-11-27].

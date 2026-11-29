# Metric dictionary and dbt semantic layer

Step 2 of `docs/superpowers/plans/2026-11-29-semantic-layer.md`. **Adopted 2026-11-29** under the
owner's delegated authority ("we have full authority on this").

## Decision

Keep both files, each hand-written, and **check that they agree**.

| File                          | Owns                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `metrics/metrics.yml`         | What a metric means: name, label, definition, owner, edge cases, golden query, tolerance |
| `dbt/models/marts/_marts.yml` | How it is calculated: source model, aggregation, time column, filter columns             |

## Options considered

| Option                                      | Verdict                                                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Generate the dbt metrics from `metrics.yml` | No. The dictionary would need aggregations, entities and dimensions written in a home-made syntax, plus a generator to maintain                 |
| Generate `metrics.yml` from dbt             | No. Golden queries, tolerances, periods and edge cases have no natural place in dbt, and the file the owner reads would become generated output |
| Checked equal (adopted)                     | Only three fields are shared, so the check is small and each file stays readable                                                                |

## The check

To be built with step 3. It fails when:

1. A dbt metric has a name in `metrics.yml` and its label differs, or its description differs from
   the definition (whitespace aside).
2. A dbt metric is in neither `metrics.yml` nor marked as supporting
   (`config.meta.supporting: true`). Supporting metrics are the parts of another metric, such as
   the denominator of a ratio.

It also prints the dictionary metrics that have no dbt metric yet, and the supporting ones.

## Consequences

- **Grain beats the dictionary's `mart` field.** A semantic model sits on the finest grain the
  screen filters by. `won_usd` is calculated from `fct_deal_forecast` (one row per deal), because
  the monthly mart widens a day range to whole months without a warning. `metrics.yml` still names
  the monthly mart for its golden query, which is unchanged. Both are held to the same answer key
  value or source data.
- **Some wording is tied to the golden check.** Definitions say "the golden quarter" because they
  are copied from the answer key. The dbt description repeats that wording. Rewording means
  changing the answer key, which needs the owner's approval.
- **New dictionary names still need approval.** `metrics.yml` must list exactly the answer key's
  metrics (rule 1a).

## `PLAN.md` D7

Before: "**All metric logic lives in SQL marts.** The YAML metric dictionary is the spec plus
expected values."

After: see Section 1 of `PLAN.md`.

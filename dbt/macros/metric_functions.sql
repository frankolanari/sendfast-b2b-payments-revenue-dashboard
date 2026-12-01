{#
    Shared calculations on filtered totals (PLAN.md D7). A dashboard filters first and divides
    after, so these can't be mart columns; they are database functions in the marts schema, used
    by the dashboard queries and the models alike. Row-level rules are mart columns instead.
    Created before the models (dbt_project.yml on-run-start) in the schema deploy/sql/roles.sql
    makes. Plain SQL, so Postgres inlines them.
#}
{% macro create_metric_functions() %}

    -- Amount against a target; empty without a target.
    create or replace function analytics.attainment(amount numeric, target numeric)
    returns numeric language sql immutable
    return amount / nullif(target, 0);

    -- What is still to be won; 0 once the target is passed, empty without a target.
    create or replace function analytics.left_to_win(target numeric, won numeric)
    returns numeric language sql immutable
    return case when target is not null then greatest(target - won, 0) end;

    -- Open pipeline over what is left to win; empty when nothing is left.
    create or replace function analytics.coverage(open_amount numeric, target numeric, won numeric)
    returns numeric language sql immutable
    return open_amount / nullif(analytics.left_to_win(target, won), 0);

    -- Open deals x average won deal x win rate / median sales cycle: amount per day.
    create or replace function analytics.sales_velocity(
        open_deals bigint, average_won numeric, win_rate numeric, cycle_days double precision
    )
    returns double precision language sql immutable
    return open_deals * average_won * win_rate / nullif(cycle_days, 0);

    -- How many times what is left to win must be open to reach it at this win rate.
    create or replace function analytics.coverage_needed(win_rate numeric)
    returns numeric language sql immutable
    return 1.0 / nullif(win_rate, 0);

    -- 1 - |forecast - actual| / actual; negative past twice the actual, empty with no actual.
    create or replace function analytics.forecast_accuracy(forecast numeric, actual numeric)
    returns numeric language sql immutable
    return 1 - abs(forecast - actual) / nullif(actual, 0);

    -- Failed transactions over all transactions.
    create or replace function analytics.failure_rate(failed numeric, transactions numeric)
    returns numeric language sql immutable
    return failed * 1.0 / nullif(transactions, 0);

    -- Disputes plus returns opened over succeeded transactions.
    create or replace function analytics.dispute_rate(opened numeric, succeeded numeric)
    returns numeric language sql immutable
    return opened * 1.0 / nullif(succeeded, 0);

    -- First day of "the last N days ending on last_day". The text keeps its digits only, between
    -- 1 and 1095 days; empty when no basis is chosen.
    create or replace function analytics.basis_first_day(basis text, last_day date)
    returns date language sql immutable
    return case
        when basis is not null
            then last_day
                - least(greatest(cast(nullif(regexp_replace(basis, '\D', '', 'g'), '') as numeric), 1), 1095)::int
                + 1
    end;

{% endmacro %}

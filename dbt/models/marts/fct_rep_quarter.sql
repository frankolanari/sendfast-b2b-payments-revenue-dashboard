-- One row per rep and quarter: bookings, forecast, target, attainment and coverage.
-- A view over the target view, so an edit shows at once. seeded_* columns ignore edits; checks
-- use them.
{{ config(materialized='view') }}

with sales as (

    select
        quarter_start,
        owner_id as rep_id,
        sum(won_usd) as won_usd,
        sum(won_deals) as won_deals,
        sum(open_usd) as open_usd,
        sum(weighted_usd) as weighted_usd,
        sum(overdue_usd) as overdue_usd,
        sum(overdue_deals) as overdue_deals
    from {{ ref('fct_sales_forecast_month') }}
    group by quarter_start, owner_id

),

at_start as (

    select
        quarter_start,
        owner_id as rep_id,
        sum(weighted_at_start_usd) as forecast_at_start_usd
    from {{ ref('fct_deal_quarters') }}
    group by quarter_start, owner_id

),

targets as (

    select * from {{ ref('fct_sales_targets') }}

),

-- Everyone with a target, plus anyone else with deals due in the quarter, so totals are complete.
keys as (

    select
        quarter_start,
        rep_id
    from targets
    union
    select
        quarter_start,
        rep_id
    from sales

),

combined as (

    select
        keys.quarter_start,
        quarters.is_complete,
        keys.rep_id,
        reps.name as rep_name,
        reps.team,
        coalesce(sales.won_usd, 0) as won_usd,
        coalesce(sales.won_deals, 0) as won_deals,
        coalesce(sales.open_usd, 0) as open_usd,
        coalesce(sales.weighted_usd, 0) as weighted_usd,
        coalesce(sales.overdue_usd, 0) as overdue_usd,
        coalesce(sales.overdue_deals, 0) as overdue_deals,
        coalesce(at_start.forecast_at_start_usd, 0) as forecast_at_start_usd,
        targets.target_usd,
        targets.seeded_target_usd,
        coalesce(targets.is_edited, false) as is_target_edited
    from keys
    inner join {{ ref('int_quarters') }} as quarters
        on keys.quarter_start = quarters.quarter_start
    left join {{ ref('dim_reps') }} as reps
        on keys.rep_id = reps.rep_id
    left join sales
        on
            keys.quarter_start = sales.quarter_start
            and keys.rep_id is not distinct from sales.rep_id
    left join at_start
        on
            keys.quarter_start = at_start.quarter_start
            and keys.rep_id is not distinct from at_start.rep_id
    left join targets
        on
            keys.quarter_start = targets.quarter_start
            and keys.rep_id = targets.rep_id

)

select
    quarter_start,
    is_complete,
    rep_id,
    rep_name,
    team,
    won_usd,
    won_deals,
    open_usd,
    weighted_usd,
    won_usd + weighted_usd as forecast_usd,
    overdue_usd,
    overdue_deals,
    forecast_at_start_usd,
    target_usd,
    seeded_target_usd,
    is_target_edited,
    analytics.attainment(won_usd, target_usd) as attainment,
    analytics.coverage(open_usd, target_usd, won_usd) as coverage,
    won_usd >= target_usd as is_target_met,
    analytics.attainment(won_usd, seeded_target_usd) as seeded_attainment,
    analytics.coverage(open_usd, seeded_target_usd, won_usd) as seeded_coverage
from combined

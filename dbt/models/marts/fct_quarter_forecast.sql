-- The quarter-end forecast, one row per amount it adds, for each quarter and point with an
-- earlier quarter to learn from (docs/proposals/2026-12-01-quarter-end-forecast.md):
--   won           won so far, at its won value
--   <stage>       open and due by quarter end: value at the point x the stage's chance of
--                 winning by quarter end
--   new_business  each earlier quarter's win from outside its forecast, at 1 / n of its value
--                 (n earlier quarters), so these rows add up to their average
-- The forecast is the sum of value_usd.

with rates as (

    select * from {{ ref('fct_quarter_stage_rates') }}

),

used as (

    select distinct
        quarter_start,
        forecast_point,
        quarters_used
    from rates

),

deals as (

    select * from {{ ref('fct_quarter_forecast_deals') }}

),

in_quarter as (

    select
        used.quarter_start,
        used.forecast_point,
        deals.opportunity_id,
        cast(null as date) as basis_quarter_start,
        case when deals.part = 'won' then 'won' else deals.stage_at_point end as part,
        case when deals.part = 'won' then deals.won_usd else deals.amount_at_point_usd end
            as amount_usd,
        case when deals.part = 'won' then 1 else coalesce(rates.rate, 0) end as rate,
        deals.account_id,
        deals.account_name,
        deals.owner_id,
        deals.rep_name,
        deals.segment,
        deals.lead_source,
        deals.close_date
    from used
    inner join deals
        on
            used.quarter_start = deals.quarter_start
            and used.forecast_point = deals.forecast_point
            and deals.part in ('won', 'due')
    left join rates
        on
            used.quarter_start = rates.quarter_start
            and used.forecast_point = rates.forecast_point
            and deals.stage_at_point = rates.stage

),

new_business as (

    select
        used.quarter_start,
        used.forecast_point,
        deals.opportunity_id,
        deals.quarter_start as basis_quarter_start,
        'new_business' as part,
        deals.won_usd as amount_usd,
        1.0 / used.quarters_used as rate,
        deals.account_id,
        deals.account_name,
        deals.owner_id,
        deals.rep_name,
        deals.segment,
        deals.lead_source,
        deals.close_date
    from used
    inner join deals
        on
            used.forecast_point = deals.forecast_point
            and deals.part = 'outside'
            and used.quarter_start > deals.quarter_start
            and cast(used.quarter_start - interval '12 months' as date) <= deals.quarter_start

),

rows_added as (

    select * from in_quarter
    union all
    select * from new_business

)

select
    rows_added.*,
    rows_added.amount_usd * rows_added.rate as value_usd,
    case
        when rows_added.forecast_point = 'today' then rows_added.amount_usd * rows_added.rate else 0
    end as forecast_today_usd,
    case
        when rows_added.forecast_point = 'start' then rows_added.amount_usd * rows_added.rate else 0
    end as forecast_start_usd
from rows_added

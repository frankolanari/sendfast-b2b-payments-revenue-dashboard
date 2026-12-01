-- One row per quarter, forecast point and deal the quarter-end forecast made at that point looks
-- at (docs/proposals/2026-12-01-quarter-end-forecast.md):
--   won      already won at the point, close date in the quarter
--   due      open at the point, close date from the day before the point to the quarter's end
--   outside  won with a close date in the quarter, but neither of those at the point
-- is_won_in_quarter: the deal was won with a close date in the quarter (the actual).

with points as (

    select * from {{ ref('int_quarter_points') }}

),

states as (

    select * from {{ ref('int_deal_states') }}

),

deals as (

    select * from {{ ref('fct_deal_forecast') }}

),

at_point as (

    select
        points.quarter_start,
        points.forecast_point,
        states.opportunity_id,
        states.stage,
        states.is_closed,
        states.close_date,
        coalesce(states.amount_usd, 0) as amount_usd,
        points.point_date,
        points.quarter_end
    from points
    inner join states
        on points.point_date = states.snapshot_date

),

due as (

    select
        quarter_start,
        forecast_point,
        opportunity_id,
        stage,
        amount_usd
    from at_point
    where
        not is_closed
        and close_date between greatest(point_date - 1, quarter_start) and quarter_end

),

won_in_quarter as (

    select
        points.quarter_start,
        points.forecast_point,
        deals.opportunity_id
    from points
    inner join deals
        on
            deals.is_won
            and deals.close_date between points.quarter_start and points.quarter_end

),

parts as (

    select
        quarter_start,
        forecast_point,
        opportunity_id,
        'due' as part,
        stage as stage_at_point,
        amount_usd as amount_at_point_usd
    from due
    union all
    select
        won.quarter_start,
        won.forecast_point,
        won.opportunity_id,
        case when at_point.stage = 'won' then 'won' else 'outside' end as part,
        at_point.stage as stage_at_point,
        at_point.amount_usd as amount_at_point_usd
    from won_in_quarter as won
    left join due
        on
            won.quarter_start = due.quarter_start
            and won.forecast_point = due.forecast_point
            and won.opportunity_id = due.opportunity_id
    left join at_point
        on
            won.quarter_start = at_point.quarter_start
            and won.forecast_point = at_point.forecast_point
            and won.opportunity_id = at_point.opportunity_id
    where due.opportunity_id is null

)

select
    parts.quarter_start,
    points.quarter_end,
    parts.forecast_point,
    points.point_date,
    parts.opportunity_id,
    parts.part,
    parts.stage_at_point,
    parts.amount_at_point_usd,
    won.opportunity_id is not null as is_won_in_quarter,
    case when won.opportunity_id is not null then deals.won_usd else 0 end as won_usd,
    deals.account_id,
    deals.account_name,
    deals.owner_id,
    deals.rep_name,
    deals.segment,
    deals.lead_source,
    deals.close_date
from parts
inner join points
    on
        parts.quarter_start = points.quarter_start
        and parts.forecast_point = points.forecast_point
inner join deals
    on parts.opportunity_id = deals.opportunity_id
left join won_in_quarter as won
    on
        parts.quarter_start = won.quarter_start
        and parts.forecast_point = won.forecast_point
        and parts.opportunity_id = won.opportunity_id

-- name: Cumulative bookings against target
-- collection: Overview
-- display: line
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Day by day through the period: won so far, the forecast from Oct 31, 2026 on (won plus weighted pipeline due by that day) and the target so far. Targets are empty under a segment or lead source filter.
with deals as (
    select *
    from analytics.fct_deal_forecast
    where close_date is not null
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
target as (
    select date_day as day, sum(target_usd) as target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = any(string_to_array({{owner_id}}, ',')) ]]
      [[ and cast({{segment}} as text) is null ]]
      [[ and cast({{lead_source}} as text) is null ]]
    group by date_day
),
days as (
    -- Every day that has a target, and every day a deal falls due.
    select date_day as day
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
    union
    select close_date from deals
),
daily as (
    select
        close_date as day,
        sum(won_usd) as won_usd,
        sum(weighted_usd) as weighted_usd
    from deals
    group by close_date
),
running as (
    select
        days.day,
        sum(coalesce(daily.won_usd, 0)) over (order by days.day) as won_usd,
        sum(coalesce(daily.weighted_usd, 0)) over (order by days.day) as weighted_usd,
        case
            when count(target.target_usd) over () > 0
                then sum(coalesce(target.target_usd, 0)) over (order by days.day)
        end as target_usd
    from days
    left join daily on days.day = daily.day
    left join target on days.day = target.day
),
today as (
    select max(as_of_date) as as_of_date from analytics.fct_deal_forecast
)
select
    r.day,
    case when r.day <= t.as_of_date then r.won_usd end as actual_usd,
    case when r.day >= t.as_of_date then r.won_usd + r.weighted_usd end as forecast_usd,
    round(r.target_usd, 2) as target_usd,
    t.as_of_date
from running as r
cross join today as t
order by r.day

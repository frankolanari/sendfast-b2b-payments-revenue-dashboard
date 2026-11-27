-- name: Reps forecast below target
-- collection: Overview
-- display: table
-- params: [date_from, date_to, owner_id]
-- description: Reps whose won plus weighted pipeline for the period is short of their target.
with target as (
    select rep_id, rep_name, round(sum(target_usd), 2) as target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = {{owner_id}} ]]
    group by rep_id, rep_name
),
sales as (
    select owner_id, sum(won_usd) as won_usd, sum(won_usd + weighted_usd) as forecast_usd
    from analytics.fct_deal_forecast
    where 1 = 1
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
    group by owner_id
),
reps as (
    select
        t.rep_name,
        t.target_usd,
        coalesce(s.won_usd, 0) as won_usd,
        coalesce(s.forecast_usd, 0) as forecast_usd,
        count(*) over () as reps_with_target
    from target as t
    left join sales as s on t.rep_id = s.owner_id
    where t.target_usd > 0
)
select
    rep_name,
    target_usd,
    won_usd,
    forecast_usd,
    target_usd - forecast_usd as short_usd,
    count(*) over () as reps_below,
    reps_with_target
from reps
where forecast_usd < target_usd
order by short_usd desc, rep_name

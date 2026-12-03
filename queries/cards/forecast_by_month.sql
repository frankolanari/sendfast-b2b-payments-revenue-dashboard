-- name: Forecast by month
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Per month of the period: won, weighted pipeline, target, and what was won in the same month a year earlier.
with months as (
    select
        month_start,
        min(date_day) as first_day,
        max(date_day) as last_day,
        round(sum(target_usd), 2) as all_target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = any(string_to_array({{owner_id}}, ',')) ]]
    group by month_start
),
target as (
    select month_start, round(sum(target_usd), 2) as target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = any(string_to_array({{owner_id}}, ',')) ]]
  [[ and cast({{segment}} as text) is null ]]
  [[ and cast({{lead_source}} as text) is null ]]
    group by month_start
),
deals as (
    select *
    from analytics.fct_deal_forecast
    where 1 = 1
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
)
select
    m.month_start as month,
    coalesce(sum(d.won_usd) filter (where d.close_date between m.first_day and m.last_day), 0) as won_usd,
    coalesce(sum(d.weighted_usd) filter (where d.close_date between m.first_day and m.last_day), 0) as weighted_usd,
    t.target_usd,
    coalesce(sum(d.won_usd) filter (
        where d.close_date between (m.first_day - interval '1 year') and (m.last_day - interval '1 year')
    ), 0) as won_year_before_usd
from months as m
left join target as t on m.month_start = t.month_start
left join deals as d
    on d.close_date between (m.first_day - interval '1 year') and m.last_day
group by m.month_start, t.target_usd
order by m.month_start

-- name: Open pipeline by close month
-- collection: Pipeline
-- display: bar
-- params: [segment, lead_source, owner_id]
-- description: Open deals not past due, by the month they are due and their stage.
select
    cast(date_trunc('month', close_date) as date) as month,
    stage,
    count(*) as deals,
    coalesce(sum(amount_usd), 0) as open_usd,
    coalesce(sum(weighted_usd), 0) as weighted_usd,
    sum(coalesce(sum(amount_usd), 0)) over (partition by cast(date_trunc('month', close_date) as date)) as month_open_usd
from analytics.fct_deal_forecast
where is_due
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by 1, stage
order by 1, stage

-- name: Win rate by lead source
-- collection: Pipeline
-- display: bar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Click a bar to filter the dashboard to that lead source.
-- viz: {graph.dimensions: [lead_source], graph.metrics: [win_rate], column_settings: {'["name","win_rate"]': {number_style: percent, decimals: 1}}}
select
    lead_source,
    avg(win_value) as win_rate,
    count(*) as closed_opportunities,
    sum(case when is_won then 1 else 0 end) as won_opportunities,
    coalesce(sum(won_amount_usd), 0) as won_usd
from analytics.fct_opportunities
where is_closed
  [[ and close_date >= {{date_from}} ]]
  [[ and close_date <= {{date_to}} ]]
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by lead_source
order by lead_source

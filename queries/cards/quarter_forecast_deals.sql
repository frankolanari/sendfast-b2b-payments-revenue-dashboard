-- name: Deals in the quarter-end forecast
-- collection: Overview
-- display: table
-- params: [segment, lead_source, owner_id]
-- description: Every deal this quarter's forecast counts as of today, with its value, its rate and the amount it adds: won so far, open and due by quarter end, and the earlier quarters' wins that make up expected new business.
select
    f.part,
    f.opportunity_id,
    f.account_id,
    f.account_name,
    f.rep_name as owner_name,
    f.amount_usd,
    f.rate,
    f.value_usd,
    f.basis_quarter_start,
    f.close_date
from analytics.fct_quarter_forecast as f
where f.forecast_point = 'today'
  and f.quarter_start = (
      select max(quarter_start) from analytics.fct_quarter_stage_rates where forecast_point = 'today'
  )
  [[ and f.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and f.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and f.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
order by f.value_usd desc, f.opportunity_id

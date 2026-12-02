-- name: Deals in the forecast
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Every deal the period's forecast counts, won or open and due, with its value, chance of winning and the amount counted: the list behind the forecast composition.
select
    d.opportunity_id,
    d.account_id,
    d.account_name,
    r.name as owner_name,
    case when d.is_won then 'won' else d.stage end as part,
    d.amount_usd,
    d.win_probability,
    d.won_usd + d.weighted_usd as counted_usd,
    d.close_date
from analytics.fct_deal_forecast as d
left join analytics.dim_reps as r on d.owner_id = r.rep_id
where (d.is_won or d.is_due)
  [[ and d.close_date >= {{date_from}} ]]
  [[ and d.close_date <= {{date_to}} ]]
  [[ and d.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and d.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
order by counted_usd desc, d.opportunity_id

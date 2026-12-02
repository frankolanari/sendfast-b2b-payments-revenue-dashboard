-- name: Deals needing attention
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Open deals past their close date, and deals due in the period whose close date has moved twice or more.
select
    case when is_past_due then 'past_due' else 'moved' end as reason,
    account_id,
    account_name,
    rep_name,
    stage,
    close_date,
    close_date_moves,
    amount_usd,
    count(*) over (partition by is_past_due) as reason_deals,
    sum(amount_usd) over (partition by is_past_due) as reason_usd
from analytics.fct_deal_forecast
where (
    is_past_due
    or (
        is_due and close_date_moves >= 2
        [[ and close_date >= {{date_from}} ]]
        [[ and close_date <= {{date_to}} ]]
    )
)
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
order by reason desc, amount_usd desc nulls last, opportunity_id

-- name: Top deals closing
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: The largest open deals due in the period.
with largest as (
select
    account_id,
    account_name,
    rep_name,
    stage,
    close_date,
    amount_usd,
    opportunity_id
from analytics.fct_deal_forecast
where is_due
  [[ and close_date >= {{date_from}} ]]
  [[ and close_date <= {{date_to}} ]]
  [[ and segment = {{segment}} ]]
  [[ and lead_source = {{lead_source}} ]]
  [[ and owner_id = {{owner_id}} ]]
order by amount_usd desc nulls last, close_date, opportunity_id
limit 5
)
select
    account_id,
    account_name,
    rep_name,
    stage,
    close_date,
    amount_usd,
    sum(amount_usd) over () as listed_usd
from largest
order by amount_usd desc nulls last, close_date, opportunity_id

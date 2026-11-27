-- name: Slippage by quarter
-- collection: Pipeline
-- display: bar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Of deals due in a quarter at its start, the share whose close date later moved past its end.
select
    quarter_start,
    bool_and(is_complete) as is_complete,
    count(*) as due_deals,
    count(*) filter (where is_slipped) as slipped_deals,
    avg(case when is_slipped then 1.0 else 0.0 end) as slippage_rate,
    coalesce(sum(amount_at_start_usd) filter (where is_slipped), 0) as slipped_usd
from analytics.fct_deal_quarters
where 1 = 1
  [[ and quarter_start >= date_trunc('quarter', cast({{date_from}} as date)) ]]
  [[ and quarter_start <= {{date_to}} ]]
  [[ and segment = {{segment}} ]]
  [[ and lead_source = {{lead_source}} ]]
  [[ and owner_id = {{owner_id}} ]]
group by quarter_start
order by quarter_start

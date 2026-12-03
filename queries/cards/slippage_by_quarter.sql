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
    avg(slip_value) as slippage_rate,
    coalesce(sum(amount_at_start_usd) filter (where is_slipped), 0) as slipped_usd
from analytics.fct_deal_quarters
where 1 = 1
  [[ and quarter_start >= date_trunc('quarter', cast({{date_from}} as date)) ]]
  [[ and quarter_start <= {{date_to}} ]]
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by quarter_start
order by quarter_start

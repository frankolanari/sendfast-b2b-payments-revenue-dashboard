-- name: Failure rate
-- collection: Risk
-- display: scalar
-- params: [date_from, date_to, segment, corridor, owner_id]
-- description: Failed / all transactions in the period.
-- viz: {column_settings: {'["name","failure_rate"]': {number_style: percent, decimals: 2}}}
select analytics.failure_rate(sum(d.failed_count), sum(d.txn_count)) as failure_rate
from analytics.fct_account_daily as d
inner join analytics.dim_accounts as a on d.account_id = a.account_id
where 1 = 1
  [[ and d.activity_date >= {{date_from}} ]]
  [[ and d.activity_date <= {{date_to}} ]]
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.corridor = any(string_to_array({{corridor}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]

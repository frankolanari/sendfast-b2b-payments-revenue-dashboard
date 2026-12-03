-- name: Failure rate by corridor and month
-- collection: Risk
-- display: line
-- params: [date_from, date_to, segment, corridor, owner_id]
-- description: Click a line to filter the dashboard to that corridor.
-- viz: {graph.dimensions: [month, corridor], graph.metrics: [failure_rate], column_settings: {'["name","failure_rate"]': {number_style: percent, decimals: 1}}}
select
    d.activity_month as month,
    d.corridor,
    analytics.failure_rate(sum(d.failed_count), sum(d.txn_count)) as failure_rate,
    sum(d.txn_count) as transactions,
    sum(d.failed_count) as failed
from analytics.fct_account_daily as d
inner join analytics.dim_accounts as a on d.account_id = a.account_id
where 1 = 1
  [[ and d.activity_date >= {{date_from}} ]]
  [[ and d.activity_date <= {{date_to}} ]]
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.corridor = any(string_to_array({{corridor}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by 1, 2
order by 1, 2

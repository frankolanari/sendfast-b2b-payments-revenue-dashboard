-- name: Volume and failure rate by corridor
-- collection: Risk
-- display: bar
-- params: [date_from, date_to, segment, corridor, owner_id]
-- description: Click a bar to filter the dashboard to that corridor.
-- viz: {graph.dimensions: [corridor], graph.metrics: [volume_usd]}
select
    d.corridor,
    sum(d.volume_usd) as volume_usd,
    sum(d.txn_count) as transactions,
    analytics.failure_rate(sum(d.failed_count), sum(d.txn_count)) as failure_rate
from analytics.fct_account_daily as d
inner join analytics.dim_accounts as a on d.account_id = a.account_id
where 1 = 1
  [[ and d.activity_date >= {{date_from}} ]]
  [[ and d.activity_date <= {{date_to}} ]]
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.corridor = any(string_to_array({{corridor}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by d.corridor
order by volume_usd desc

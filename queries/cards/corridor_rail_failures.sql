-- name: Failure rate by corridor and rail
-- collection: Risk
-- display: table
-- params: [date_from, date_to, segment, corridor, owner_id]
-- description: Payments, failures and failure rate for each corridor on each payment rail.
select
    d.corridor,
    d.rail,
    sum(d.txn_count) as transactions,
    sum(d.failed_count) as failed,
    analytics.failure_rate(sum(d.failed_count), sum(d.txn_count)) as failure_rate
from analytics.fct_account_daily as d
inner join analytics.dim_accounts as a on d.account_id = a.account_id
where 1 = 1
  [[ and d.activity_date >= {{date_from}} ]]
  [[ and d.activity_date <= {{date_to}} ]]
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.corridor = any(string_to_array({{corridor}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
group by d.corridor, d.rail
order by d.corridor, d.rail

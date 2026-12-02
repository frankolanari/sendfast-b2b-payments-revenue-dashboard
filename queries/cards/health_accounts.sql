-- name: Accounts by health
-- collection: Risk
-- display: table
-- params: [date_to, segment, owner_id]
-- required: [date_to]
-- description: Every live account in the month of the To date with its health status and what drives it: the list behind the health bar.
select
    h.account_id,
    a.name as account_name,
    a.segment,
    r.name as rep_name,
    h.health_status,
    h.health_score,
    h.failure_rate,
    h.volume_trend,
    h.volume_usd,
    h.net_revenue_usd
from analytics.fct_account_health_monthly as h
inner join analytics.dim_accounts as a on h.account_id = a.account_id
left join analytics.dim_reps as r on a.owner_id = r.rep_id
where h.month_start = date_trunc('month', cast({{date_to}} as date))
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
order by h.net_revenue_usd desc nulls last, h.account_id

-- name: Cohort accounts
-- collection: Revenue
-- display: table
-- params: [segment, lead_source]
-- description: Every account behind the cohort retention grid, month by month since go-live (0-12): how it stood that month (active, quiet, contract ended or no payment yet), its last payment by the month's end, its revenue that month and in month 1, how many months so far were active, and whether it has churned since.
select
    c.account_id,
    a.name as account_name,
    r.name as owner_name,
    c.segment,
    c.cohort_quarter,
    a.live_date,
    c.months_since_live,
    c.month_start,
    c.month_status,
    c.is_active,
    c.last_payment_date,
    c.net_revenue_usd,
    c.base_revenue_usd,
    c.active_months_to_date,
    a.churn_type,
    a.churn_date
from analytics.fct_cohort_account_months as c
inner join analytics.dim_accounts as a on c.account_id = a.account_id
left join analytics.dim_reps as r on a.owner_id = r.rep_id
where c.months_since_live <= 12
  [[ and c.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and c.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
order by c.cohort_quarter, a.name, c.account_id, c.months_since_live

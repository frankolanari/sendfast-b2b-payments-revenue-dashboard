-- name: Rep accounts
-- collection: Team
-- display: table
-- params: [owner_id]
-- description: Every account a rep owns (every account, with no rep chosen): whether it is a customer, when it went live and whether it has churned, its net revenue over the 12 months to 2026-10-31, its open deals and its wins.
with mine as (
    select *
    from analytics.dim_accounts
    where crm_account_id is not null and not is_excluded
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
revenue as (
    select m.account_id, sum(m.net_revenue_usd) as net_revenue_12m_usd
    from analytics.fct_revenue_monthly as m
    inner join mine as a on m.account_id = a.account_id
    where m.revenue_month > (select max(as_of_date) from analytics.fct_deal_forecast) - interval '12 months'
    group by m.account_id
),
deals as (
    select
        o.account_id,
        count(*) filter (where o.is_open) as open_deals,
        coalesce(sum(o.amount_usd) filter (where o.is_open), 0) as open_pipeline_usd,
        count(*) filter (where o.is_won) as won_deals,
        coalesce(sum(o.won_amount_usd), 0) as won_usd
    from analytics.fct_opportunities as o
    inner join mine as a on o.account_id = a.account_id
    group by o.account_id
)
select
    a.account_id,
    a.name as account_name,
    a.segment,
    a.industry,
    a.country,
    a.is_customer,
    a.live_date,
    a.churn_type,
    a.churn_date,
    coalesce(r.net_revenue_12m_usd, 0) as net_revenue_12m_usd,
    coalesce(d.open_deals, 0) as open_deals,
    coalesce(d.open_pipeline_usd, 0) as open_pipeline_usd,
    coalesce(d.won_deals, 0) as won_deals,
    coalesce(d.won_usd, 0) as won_usd
from mine as a
left join revenue as r on a.account_id = r.account_id
left join deals as d on a.account_id = d.account_id
order by net_revenue_12m_usd desc, a.name, a.account_id

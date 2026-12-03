-- Revenue retention: for each customer account and each month from a year into the data window, its
-- net revenue that month and 12 months earlier, for accounts that were live by the end of that
-- earlier month. Churned accounts stay in (current revenue 0): that is what retention counts.
-- Every account in the base has a row for the month, whether or not it earned anything.

with accounts as (

    select
        account_id,
        live_date
    from {{ ref('dim_accounts') }}
    where is_customer and not is_excluded and live_date is not null

),

months as (

    select cast(series as date) as retention_month
    from generate_series(
        {{ month_of(window_start()) }} + interval '12 months',
        {{ month_of(as_of_date()) }},
        interval '1 month'
    ) as series

),

base as (

    select
        accounts.account_id,
        months.retention_month
    from accounts
    inner join months
        on accounts.live_date < months.retention_month - interval '11 months'

),

revenue as (

    select * from {{ ref('fct_revenue_monthly') }}

),

paired as (

    select
        base.account_id,
        base.retention_month,
        coalesce(
            sum(revenue.net_revenue_usd) filter (
                where revenue.revenue_month = base.retention_month
            ),
            0
        ) as current_revenue_usd,
        coalesce(
            sum(revenue.net_revenue_usd) filter (
                where revenue.revenue_month = base.retention_month - interval '12 months'
            ),
            0
        ) as earlier_revenue_usd
    from base
    left join revenue
        on base.account_id = revenue.account_id
    group by base.account_id, base.retention_month

)

select
    account_id,
    retention_month,
    current_revenue_usd,
    earlier_revenue_usd,
    least(current_revenue_usd, earlier_revenue_usd) as kept_revenue_usd
from paired

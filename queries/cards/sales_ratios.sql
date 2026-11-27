-- name: Win rate, sales cycle and deal size
-- collection: Overview
-- display: table
-- params: [date_from, date_to, basis_days, segment, lead_source, owner_id]
-- description: Closed deals in the period, or in the last N days ending with it, against the same number of days before.
with bounds as (
    -- The days the ratios rest on: the period, or the last N days ending with it, never past the
    -- data's last day.
    select
        last_day,
        coalesce(
            [[ last_day - least(greatest(cast(nullif(regexp_replace({{basis_days}}, '\D', '', 'g'), '') as numeric), 1), 1095)::int + 1, ]]
            [[ {{date_from}}, ]]
            first_day
        ) as first_day
    from (
        select
            least([[ {{date_to}}, ]] max(as_of_date)) as last_day,
            min(close_date) as first_day
        from analytics.fct_deal_forecast
    ) as data
),
windows as (
    select 'current' as span, first_day, last_day from bounds
    union all
    select 'previous', first_day - (last_day - first_day + 1), first_day - 1 from bounds
),
measured as (
    select
        w.span,
        w.first_day,
        w.last_day,
        count(d.opportunity_id) as closed_deals,
        count(d.opportunity_id) filter (where d.is_won) as won_deals,
        avg(case when d.is_won then 1.0 when d.is_closed then 0.0 end) as win_rate,
        percentile_cont(0.5) within group (order by d.sales_cycle_days)
        filter (where d.is_won) as sales_cycle_days,
        percentile_cont(0.5) within group (order by d.amount_usd)
        filter (where d.is_won) as deal_size_usd
    from windows as w
    left join (
        select *
        from analytics.fct_deal_forecast
        where is_closed
  [[ and segment = {{segment}} ]]
  [[ and lead_source = {{lead_source}} ]]
  [[ and owner_id = {{owner_id}} ]]
    ) as d on d.close_date between w.first_day and w.last_day
    group by w.span, w.first_day, w.last_day
)
select
    c.first_day,
    c.last_day,
    p.first_day as previous_first_day,
    p.last_day as previous_last_day,
    c.closed_deals,
    c.won_deals,
    p.closed_deals as previous_closed_deals,
    p.won_deals as previous_won_deals,
    c.win_rate,
    p.win_rate as previous_win_rate,
    c.sales_cycle_days,
    p.sales_cycle_days as previous_sales_cycle_days,
    c.deal_size_usd,
    p.deal_size_usd as previous_deal_size_usd,
    c.win_rate - p.win_rate as win_rate_change,
    c.sales_cycle_days - p.sales_cycle_days as sales_cycle_change_days,
    c.deal_size_usd - p.deal_size_usd as deal_size_change_usd
from measured as c
inner join measured as p on c.span = 'current' and p.span = 'previous'

-- name: Rep scorecard
-- collection: Team
-- display: table
-- params: [date_from, date_to, basis_days, owner_id]
-- description: Per rep for the period: target, won, forecast and pipeline created; win rate, cycle and velocity on the chosen basis; overdue and clean open deals today.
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
reps as (
    select distinct rep_id, rep_name, team
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = {{owner_id}} ]]
),
target as (
    -- Ratios divide by the unrounded target (nine places removes division noise); cents are
    -- for display, in the final select.
    select rep_id, round(sum(target_usd), 9) as target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
    group by rep_id
),
year_target as (
    select t.rep_id, round(sum(t.target_usd), 9) as target_usd
    from analytics.fct_target_daily as t
    cross join bounds as b
    where t.date_day > b.last_day - 365 and t.date_day <= b.last_day
    group by t.rep_id
),
year_won as (
    select d.owner_id, sum(d.won_usd) as won_usd
    from analytics.fct_deal_forecast as d
    cross join bounds as b
    where d.close_date > b.last_day - 365 and d.close_date <= b.last_day
    group by d.owner_id
),
period as (
    select
        owner_id,
        sum(won_usd) as won_usd,
        sum(weighted_usd) as weighted_usd
    from analytics.fct_deal_forecast
    where 1 = 1
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
    group by owner_id
),
created as (
    select owner_id, sum(amount_usd) as created_usd
    from analytics.fct_deal_forecast
    where 1 = 1
      [[ and created_date >= {{date_from}} ]]
      [[ and created_date <= {{date_to}} ]]
    group by owner_id
),
ratios as (
    select
        d.owner_id,
        count(*) as closed_deals,
        avg(case when d.is_won then 1.0 else 0.0 end) as win_rate,
        -- Won deals only (metrics.yml: sales_cycle_days).
        percentile_cont(0.5) within group (order by d.sales_cycle_days)
        filter (where d.is_won) as sales_cycle_days,
        avg(d.amount_usd) filter (where d.is_won) as average_won_usd
    from analytics.fct_deal_forecast as d
    cross join bounds as b
    where d.is_closed and d.close_date between b.first_day and b.last_day
    group by d.owner_id
),
today as (
    select
        owner_id,
        count(*) as open_deals,
        count(*) filter (where is_past_due) as overdue_deals,
        coalesce(sum(amount_usd) filter (where is_past_due), 0) as overdue_usd,
        count(*) filter (where amount_usd is null) as no_amount_deals,
        count(*) filter (where lead_source = 'unknown') as no_source_deals,
        avg(case when is_clean then 1.0 else 0.0 end) as clean_share
    from analytics.fct_deal_forecast
    where is_open
    group by owner_id
)
select
    r.rep_id,
    r.rep_name,
    r.team,
    round(t.target_usd, 2) as target_usd,
    coalesce(p.won_usd, 0) as won_usd,
    coalesce(p.won_usd, 0) / nullif(t.target_usd, 0) as attainment,
    coalesce(yw.won_usd, 0) / nullif(yt.target_usd, 0) as year_attainment,
    coalesce(p.won_usd, 0) + coalesce(p.weighted_usd, 0) as forecast_usd,
    (coalesce(p.won_usd, 0) + coalesce(p.weighted_usd, 0)) / nullif(t.target_usd, 0) as forecast_attainment,
    coalesce(c.created_usd, 0) as created_usd,
    coalesce(x.closed_deals, 0) as closed_deals,
    x.win_rate,
    x.sales_cycle_days,
    coalesce(n.open_deals, 0) * x.average_won_usd * x.win_rate
    / nullif(x.sales_cycle_days, 0) as velocity_usd_per_day,
    coalesce(n.open_deals, 0) as open_deals,
    coalesce(n.overdue_deals, 0) as overdue_deals,
    coalesce(n.overdue_usd, 0) as overdue_usd,
    coalesce(n.no_amount_deals, 0) as no_amount_deals,
    coalesce(n.no_source_deals, 0) as no_source_deals,
    n.clean_share
from reps as r
left join target as t on r.rep_id = t.rep_id
left join year_target as yt on r.rep_id = yt.rep_id
left join year_won as yw on r.rep_id = yw.owner_id
left join period as p on r.rep_id = p.owner_id
left join created as c on r.rep_id = c.owner_id
left join ratios as x on r.rep_id = x.owner_id
left join today as n on r.rep_id = n.owner_id
order by r.team, r.rep_name

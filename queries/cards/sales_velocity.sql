-- name: Sales velocity by group
-- collection: Pipeline
-- display: table
-- params: [date_from, date_to, basis_days, segment, lead_source, owner_id]
-- description: Open deals (as of 2026-10-31) x average won deal x win rate / median sales cycle, overall (dimension 'all') and grouped by segment, lead source, rep, sales team and industry. Won deal, win rate and cycle use deals closed in the period, or in the last N days ending with it.
-- viz: {column_settings: {'["name","win_rate"]': {number_style: percent, decimals: 1}}}
with bounds as (
    -- Where a last-N-days basis ends: the period's end, never past the data's last day.
    select least([[ {{date_to}}, ]] max(as_of_date)) as last_day
    from analytics.fct_deal_forecast
),
deals as (
    select
        o.*,
        o.is_closed
        and o.close_date >= coalesce(
            [[ analytics.basis_first_day(cast({{basis_days}} as text), b.last_day), ]]
            [[ {{date_from}}, ]]
            o.close_date
        )
        and o.close_date <= coalesce(
            [[ case when cast({{basis_days}} as text) is not null then b.last_day end, ]]
            [[ {{date_to}}, ]]
            o.close_date
        ) as closed_in_period
    from analytics.fct_opportunities as o
    cross join bounds as b
    where 1 = 1
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
grouped as (
    select
        g.dimension,
        coalesce(g.grp, 'unknown') as grp,
        count(*) filter (where d.is_open) as open_deals,
        count(*) filter (where d.closed_in_period) as closed_deals,
        count(*) filter (where d.closed_in_period and d.is_won) as won_deals,
        avg(d.win_value) filter (where d.closed_in_period) as win_rate,
        avg(d.won_amount_usd) filter (where d.closed_in_period) as avg_won_usd,
        percentile_cont(0.5) within group (order by d.won_cycle_days)
        filter (where d.closed_in_period) as cycle_days
    from deals as d
    cross join lateral (
        values
            ('all', 'all'),
            ('segment', d.segment),
            ('lead_source', d.lead_source),
            ('rep', d.rep_name),
            ('team', d.rep_team),
            ('industry', d.industry)
    ) as g (dimension, grp)
    group by g.dimension, coalesce(g.grp, 'unknown')
)
select
    dimension,
    grp,
    open_deals,
    avg_won_usd,
    win_rate,
    cycle_days,
    analytics.sales_velocity(open_deals, avg_won_usd, win_rate, cycle_days) as velocity_usd_per_day,
    closed_deals,
    won_deals
from grouped
where open_deals > 0 or closed_deals > 0
order by dimension, velocity_usd_per_day desc nulls last, grp

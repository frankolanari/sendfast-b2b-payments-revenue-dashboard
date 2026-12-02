-- name: Quarter-end forecast
-- collection: Overview
-- display: table
-- params: [segment, lead_source, owner_id]
-- description: This quarter's forecast as of today, part by part: won so far, each stage's open deals due by quarter end times its chance of winning by quarter end, and expected new business, with the counts behind each rate and the weighted forecast for comparison.
with today as (
    select
        max(quarter_start) as quarter_start,
        max(as_of_date) + 1 as point_date
    from analytics.fct_quarter_stage_rates
    cross join (select max(as_of_date) as as_of_date from analytics.fct_deal_forecast) as a
    where forecast_point = 'today'
),
added as (
    select f.*
    from analytics.fct_quarter_forecast as f
    inner join today as t on f.quarter_start = t.quarter_start
    where f.forecast_point = 'today'
      [[ and f.segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and f.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and f.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
rates as (
    select r.*
    from analytics.fct_quarter_stage_rates as r
    inner join today as t on r.quarter_start = t.quarter_start
    where r.forecast_point = 'today'
),
basis as (
    select distinct quarters_used, first_basis_quarter_start, last_basis_quarter_start
    from rates
),
listed as (
    -- Every part is listed, in a fixed order, even when empty.
    select 'won' as part, 0 as position
    union all
    select stage, 10 - stage_rank from analytics.dim_stages where is_open_stage
    union all
    select 'new_business', 20
),
weighted as (
    -- The weighted forecast of the same quarter and deals, for comparison.
    select coalesce(sum(d.won_usd + d.weighted_usd), 0) as weighted_forecast_usd
    from analytics.fct_deal_forecast as d
    inner join today as t
        on d.close_date >= t.quarter_start and d.close_date < t.quarter_start + interval '3 months'
    where true
      [[ and d.segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and d.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and d.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
)
select
    l.part,
    l.position,
    count(a.opportunity_id) as deals,
    coalesce(sum(a.amount_usd), 0) as amount_usd,
    case
        when l.part = 'won' then 1
        when l.part = 'new_business' then 1.0 / b.quarters_used
        else r.rate
    end as rate,
    r.due_deals as rate_due_deals,
    r.won_deals as rate_won_deals,
    coalesce(sum(a.value_usd), 0) as value_usd,
    sum(coalesce(sum(a.value_usd), 0)) over () as forecast_usd,
    -- The open deals' subtotal: every stage together.
    sum(count(a.opportunity_id)) filter (where l.part not in ('won', 'new_business')) over ()
        as pipeline_deals,
    sum(coalesce(sum(a.amount_usd), 0)) filter (where l.part not in ('won', 'new_business'))
        over () as pipeline_amount_usd,
    sum(coalesce(sum(a.value_usd), 0)) filter (where l.part not in ('won', 'new_business'))
        over () as pipeline_value_usd,
    b.quarters_used,
    b.first_basis_quarter_start,
    b.last_basis_quarter_start,
    t.quarter_start,
    t.point_date - t.quarter_start as days_in,
    w.weighted_forecast_usd
from listed as l
left join added as a on l.part = a.part
left join rates as r on l.part = r.stage
cross join basis as b
cross join today as t
cross join weighted as w
group by
    l.part, l.position, r.rate, r.due_deals, r.won_deals, b.quarters_used,
    b.first_basis_quarter_start, b.last_basis_quarter_start, t.quarter_start, t.point_date,
    w.weighted_forecast_usd
order by l.position

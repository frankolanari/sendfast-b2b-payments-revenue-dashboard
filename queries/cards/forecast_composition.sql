-- name: Forecast composition
-- collection: Overview
-- display: bar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: How the period's forecast adds up: deals already won at full value, then each stage's open deals due, their value times the stage's chance of winning.
with deals as (
    select *
    from analytics.fct_deal_forecast
    where close_date is not null
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
parts as (
    select 'won' as part, 0 as position, won_usd as value_usd, amount_usd, opportunity_id
    from deals
    where is_won
    union all
    select d.stage, 10 - s.stage_rank, d.weighted_usd, d.amount_usd, d.opportunity_id
    from deals as d
    inner join analytics.dim_stages as s on d.stage = s.stage
    where d.is_due
),
listed as (
    -- Every part is listed, in a fixed order, even when empty.
    select 'won' as part, 0 as position
    union all
    select stage, 10 - stage_rank from analytics.dim_stages where is_open_stage
),
rates as (
    -- Each stage's chance of winning today, and the closed deals it is measured on.
    select stage, probability, closed_deals, won_deals
    from analytics.fct_stage_probability
    where snapshot_date = (select max(as_of_date) + 1 from analytics.fct_deal_forecast)
),
past as (
    select
        count(*) as past_due_deals,
        coalesce(sum(amount_usd), 0) as past_due_usd
    from deals
    where is_past_due
)
select
    l.part,
    l.position,
    count(p.opportunity_id) as deals,
    coalesce(sum(p.value_usd), 0) as value_usd,
    coalesce(sum(p.value_usd), 0) / nullif(sum(sum(p.value_usd)) over (), 0) as share,
    coalesce(sum(sum(p.value_usd)) over (), 0) as forecast_usd,
    coalesce(sum(p.amount_usd), 0) as amount_usd,
    count(p.opportunity_id) filter (where p.amount_usd is null) as no_amount_deals,
    case when l.part = 'won' then 1 else r.probability end as probability,
    r.closed_deals as rate_closed_deals,
    r.won_deals as rate_won_deals,
    r.closed_deals - r.won_deals as rate_lost_deals,
    sum(count(p.opportunity_id)) over () as all_deals,
    sum(coalesce(sum(p.amount_usd), 0)) over () as all_amount_usd,
    x.past_due_deals,
    x.past_due_usd
from listed as l
left join parts as p on l.part = p.part
left join rates as r on l.part = r.stage
cross join past as x
group by
    l.part, l.position, r.probability, r.closed_deals, r.won_deals, x.past_due_deals, x.past_due_usd
order by l.position

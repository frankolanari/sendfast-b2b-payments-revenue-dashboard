-- name: Open pipeline by stage
-- collection: Overview
-- display: bar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Open deals with a close date in the period: those on time by sales stage in order, those past their close date apart, and the total of both.
with deals as (
    select *
    from analytics.fct_deal_forecast
    where is_open
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
past as (
    select
        count(*) as past_due_deals,
        coalesce(sum(amount_usd), 0) as past_due_usd
    from deals
    where is_past_due
)
select
    s.stage,
    s.stage_rank,
    count(d.opportunity_id) as deals,
    coalesce(sum(d.amount_usd), 0) as open_usd,
    coalesce(sum(d.weighted_usd), 0) as weighted_usd,
    sum(count(d.opportunity_id)) over () as all_deals,
    sum(coalesce(sum(d.amount_usd), 0)) over () as all_open_usd,
    p.past_due_deals,
    p.past_due_usd,
    sum(count(d.opportunity_id)) over () + p.past_due_deals as total_open_deals,
    sum(coalesce(sum(d.amount_usd), 0)) over () + p.past_due_usd as total_open_usd
from analytics.dim_stages as s
left join deals as d on s.stage = d.stage and d.is_due
cross join past as p
where s.is_open_stage
group by s.stage, s.stage_rank, p.past_due_deals, p.past_due_usd
order by s.stage_rank

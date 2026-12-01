-- name: Deals behind the chance of winning
-- collection: Overview
-- display: table
-- params: []
-- description: The closed deals each stage's chance of winning is measured on today, marked won or lost: those that had reached the stage and closed in the 12 months to 2026-10-31.
with today as (
    select max(as_of_date) + 1 as snapshot_date
    from analytics.fct_deal_forecast
)
select
    p.stage,
    p.opportunity_id,
    d.account_id,
    d.account_name,
    r.name as owner_name,
    d.amount_usd,
    case when p.is_won then 'won' else 'lost' end as outcome,
    d.close_date
from analytics.fct_stage_probability_deals as p
inner join today as t on p.snapshot_date = t.snapshot_date
inner join analytics.fct_deal_forecast as d on p.opportunity_id = d.opportunity_id
left join analytics.dim_reps as r on d.owner_id = r.rep_id
order by d.close_date desc, p.opportunity_id, p.stage

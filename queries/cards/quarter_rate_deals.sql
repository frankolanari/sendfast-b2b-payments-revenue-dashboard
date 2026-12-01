-- name: Deals behind the chance of winning by quarter end
-- collection: Overview
-- display: table
-- params: []
-- description: The deals each stage's chance of winning by quarter end is measured on: open in the stage and due, as many days into each earlier quarter as today is into this one, with what became of them.
with today as (
    select quarter_start, first_basis_quarter_start, last_basis_quarter_start
    from analytics.fct_quarter_stage_rates
    where forecast_point = 'today'
    order by quarter_start desc
    limit 1
)
select
    q.stage_at_point as stage,
    q.quarter_start,
    q.opportunity_id,
    q.account_id,
    q.account_name,
    q.rep_name as owner_name,
    q.amount_at_point_usd as amount_usd,
    case
        when q.is_won_in_quarter then 'won_in_quarter'
        when d.is_won then 'won_later'
        when d.stage = 'lost' then 'lost'
        else 'open'
    end as outcome,
    d.close_date
from analytics.fct_quarter_forecast_deals as q
cross join today as t
inner join analytics.fct_deal_forecast as d on q.opportunity_id = d.opportunity_id
where q.forecast_point = 'today'
  and q.part = 'due'
  and q.quarter_start between t.first_basis_quarter_start and t.last_basis_quarter_start
order by q.quarter_start desc, q.amount_at_point_usd desc, q.opportunity_id

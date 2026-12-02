-- name: Source deals
-- collection: Pipeline
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Every deal created in the period behind Source performance: company, owner, deal size, stage, the day it entered that stage, its outcome and, if won, its first payment since.
with entries as (
    select
        opportunity_id,
        stage,
        cast(max(entered_at) at time zone 'UTC' as date) as entered_date
    from analytics.fct_stage_transitions
    group by opportunity_id, stage
)
select
    o.opportunity_id,
    o.account_id,
    a.name as account_name,
    r.name as owner_name,
    o.segment,
    o.lead_source,
    o.rep_name,
    o.rep_team,
    o.industry,
    o.amount_usd,
    o.stage,
    o.outcome,
    e.entered_date,
    o.is_activated,
    o.first_payment_date
from analytics.fct_opportunities as o
inner join analytics.dim_accounts as a on o.account_id = a.account_id
left join analytics.dim_reps as r on o.owner_id = r.rep_id
left join entries as e on o.opportunity_id = e.opportunity_id and o.stage = e.stage
where 1 = 1
  [[ and o.created_date >= {{date_from}} ]]
  [[ and o.created_date <= {{date_to}} ]]
  [[ and o.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and o.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and o.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
order by o.created_date desc, o.opportunity_id

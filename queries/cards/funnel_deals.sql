-- name: Funnel deals
-- collection: Pipeline
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: The leads behind the funnel, followed to their deals: company, owner, deal size, how far each got, the day it last entered each stage, and the first payment after a win.
with entries as (
    select
        opportunity_id,
        cast(max(entered_at) filter (where stage = 'discovery') at time zone 'UTC' as date) as discovery_date,
        cast(max(entered_at) filter (where stage = 'qualified') at time zone 'UTC' as date) as qualified_date,
        cast(max(entered_at) filter (where stage = 'proposal') at time zone 'UTC' as date) as proposal_date,
        cast(max(entered_at) filter (where stage = 'negotiation') at time zone 'UTC' as date) as negotiation_date,
        cast(max(entered_at) filter (where stage = 'won') at time zone 'UTC' as date) as won_date
    from analytics.fct_stage_transitions
    group by opportunity_id
),
journeys as (
    select *
    from analytics.fct_lead_journeys
    where 1 = 1
      [[ and created_date >= {{date_from}} ]]
      [[ and created_date <= {{date_to}} ]]
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
)
select
    j.lead_id,
    j.account_id,
    a.name as account_name,
    r.name as rep_name,
    j.amount_usd,
    j.created_date,
    j.stage_reached,
    j.outcome,
    e.discovery_date,
    e.qualified_date,
    e.proposal_date,
    e.negotiation_date,
    e.won_date,
    j.is_activated,
    j.first_payment_date
from journeys as j
left join analytics.dim_accounts as a on j.account_id = a.account_id
left join analytics.dim_reps as r on j.owner_id = r.rep_id
left join entries as e on j.opportunity_id = e.opportunity_id
order by j.created_date desc, j.lead_id

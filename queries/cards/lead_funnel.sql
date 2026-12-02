-- name: Lead to won funnel
-- collection: Pipeline
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Leads created in the period, followed to their deals and on to the first payment after a win: how many reached each step, how many were lost, are still open or won but not yet paying there, and the median time spent in each step.
with steps as (
    select 0 as stage_rank, 'lead' as stage
    union all
    select stage_rank, stage from analytics.dim_stages where stage_rank is not null
    union all
    -- The last step (owner, 2026-12-01): won, and the account has paid since.
    select 6, 'activated'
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
),
counted as (
    select
        steps.stage,
        steps.stage_rank,
        count(j.lead_id) as reached,
        count(j.lead_id) filter (where j.stage_reached = steps.stage_rank and j.outcome = 'lost') as lost_here,
        count(j.lead_id) filter (where j.stage_reached = steps.stage_rank and j.outcome = 'open') as open_here,
        coalesce(sum(j.amount_usd) filter (where j.stage_reached = steps.stage_rank and j.outcome = 'lost'), 0) as lost_here_usd,
        coalesce(sum(j.amount_usd) filter (where j.stage_reached = steps.stage_rank and j.outcome = 'open'), 0) as open_here_usd,
        -- Won but not paying yet: the drop-off between won and activated.
        count(j.lead_id) filter (where steps.stage = 'won' and not j.is_activated) as unpaid_here,
        coalesce(sum(j.amount_usd) filter (where steps.stage = 'won' and not j.is_activated), 0) as unpaid_here_usd,
        coalesce(sum(j.amount_usd), 0) as value_usd
    from steps
    left join journeys as j
        on
            (steps.stage_rank <= 5 and j.stage_reached >= steps.stage_rank)
            or (steps.stage_rank = 6 and j.is_activated)
    group by steps.stage, steps.stage_rank
),
times as (
    -- Time in each step, for these leads: lead to deal, each completed stay in a stage, and won
    -- to first payment.
    select 'lead' as stage, cast(lead_days as numeric) as days
    from journeys
    where lead_days is not null
    union all
    select t.stage, t.days_in_stage
    from analytics.fct_stage_transitions as t
    inner join journeys as j on t.opportunity_id = j.opportunity_id
    where t.days_in_stage is not null
      and t.stage in ('discovery', 'qualified', 'proposal', 'negotiation')
    union all
    select 'activated', cast(days_to_first_payment as numeric)
    from journeys
    where is_activated
),
medians as (
    select
        stage,
        percentile_cont(0.5) within group (order by days) as median_days,
        count(*) as timed
    from times
    group by stage
)
select
    c.*,
    m.median_days,
    coalesce(m.timed, 0) as timed
from counted as c
left join medians as m on c.stage = m.stage
order by c.stage_rank

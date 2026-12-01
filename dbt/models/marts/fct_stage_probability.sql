-- Stage probability at each snapshot day: of deals that entered the stage and closed in the
-- 12 months before that day, the share won. The deals counted are listed in
-- fct_stage_probability_deals.

with states as (

    select * from {{ ref('int_deal_states') }}

),

stage_list as (

    select
        stage,
        stage_rank
    from {{ ref('dim_stages') }}
    where is_open_stage

),

snapshots as (

    select distinct snapshot_date from states

),

outcomes as (

    select * from {{ ref('fct_stage_probability_deals') }}

)

select
    snapshots.snapshot_date,
    stage_list.stage,
    stage_list.stage_rank,
    count(outcomes.opportunity_id) as closed_deals,
    count(outcomes.opportunity_id) filter (where outcomes.is_won) as won_deals,
    cast(count(outcomes.opportunity_id) filter (where outcomes.is_won) as numeric)
    / nullif(count(outcomes.opportunity_id), 0) as probability
from snapshots
cross join stage_list
left join outcomes
    on
        snapshots.snapshot_date = outcomes.snapshot_date
        and stage_list.stage = outcomes.stage
group by snapshots.snapshot_date, stage_list.stage, stage_list.stage_rank

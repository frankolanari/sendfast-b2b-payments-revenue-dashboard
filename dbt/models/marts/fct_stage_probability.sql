-- Stage probability at each snapshot day: of deals that entered the stage and closed in the
-- 12 months before that day, the share won.

with states as (

    select * from {{ ref('int_deal_states') }}

),

entered as (

    select distinct
        opportunity_id,
        stage,
        {{ utc_date('entered_at') }} as entered_date
    from {{ ref('stg_crm__opportunity_stage_history') }}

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

recently_closed as (

    select
        snapshot_date,
        opportunity_id,
        stage = 'won' as is_won
    from states
    where
        is_closed
        and stage_entered_date >= cast(snapshot_date - interval '12 months' as date)

),

outcomes as (

    select distinct
        recently_closed.snapshot_date,
        recently_closed.opportunity_id,
        recently_closed.is_won,
        entered.stage
    from recently_closed
    inner join entered
        on
            recently_closed.opportunity_id = entered.opportunity_id
            and recently_closed.snapshot_date > entered.entered_date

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

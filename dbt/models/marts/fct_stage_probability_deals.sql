-- The closed deals each stage probability is measured on: at each snapshot day, every deal that
-- closed in the 12 months before that day, once for each open stage it had entered. One row per
-- snapshot, stage and deal.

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

    select stage
    from {{ ref('dim_stages') }}
    where is_open_stage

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

)

select distinct
    recently_closed.snapshot_date,
    entered.stage,
    recently_closed.opportunity_id,
    recently_closed.is_won
from recently_closed
inner join entered
    on
        recently_closed.opportunity_id = entered.opportunity_id
        and recently_closed.snapshot_date > entered.entered_date
inner join stage_list
    on entered.stage = stage_list.stage

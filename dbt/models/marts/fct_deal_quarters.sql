-- One row per deal that was open at a quarter's start and due in that quarter: its weighted value
-- at that moment (the forecast at quarter start) and whether its close date later slipped past
-- the quarter's end.

with quarters as (

    select * from {{ ref('int_quarters') }}

),

due as (

    select
        quarters.quarter_start,
        quarters.quarter_end,
        quarters.is_complete,
        states.opportunity_id,
        states.stage as stage_at_start,
        states.close_date as close_date_at_start,
        coalesce(states.amount_usd, 0) as amount_at_start_usd
    from quarters
    inner join {{ ref('int_deal_states') }} as states
        on
            quarters.quarter_start = states.snapshot_date
            and not states.is_closed
            and states.close_date between quarters.quarter_start and quarters.quarter_end

),

slipped as (

    -- Any later change, up to the as-of date, that moved the close date past the quarter.
    select distinct
        due.quarter_start,
        due.opportunity_id
    from due
    inner join {{ ref('stg_crm__opportunity_history') }} as changes
        on
            due.opportunity_id = changes.opportunity_id
            and changes.field = 'close_date'
            and {{ utc_date('changes.changed_at') }} >= due.quarter_start
            and due.quarter_end < changes.close_date

),

deals as (

    select * from {{ ref('fct_opportunities') }}

),

probability as (

    select * from {{ ref('fct_stage_probability') }}

)

select
    due.quarter_start,
    due.is_complete,
    due.opportunity_id,
    deals.account_id,
    deals.owner_id,
    deals.rep_name,
    deals.segment,
    deals.lead_source,
    due.stage_at_start,
    due.close_date_at_start,
    due.amount_at_start_usd,
    due.amount_at_start_usd * coalesce(probability.probability, 0) as weighted_at_start_usd,
    slipped.opportunity_id is not null as is_slipped,
    -- A slippage rate is the average of this (D7).
    case when slipped.opportunity_id is not null then 1.0 else 0.0 end as slip_value
from due
inner join deals
    on due.opportunity_id = deals.opportunity_id
left join probability
    on
        due.quarter_start = probability.snapshot_date
        and due.stage_at_start = probability.stage
left join slipped
    on
        due.quarter_start = slipped.quarter_start
        and due.opportunity_id = slipped.opportunity_id

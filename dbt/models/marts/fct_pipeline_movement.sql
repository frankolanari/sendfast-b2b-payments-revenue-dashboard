-- How each quarter's pipeline (open deals due in the quarter) got from its start to its end.
-- Per deal: start + created + moved_in + increased - decreased - moved_out - lost - won = end.
-- All amounts are positive; the category says which way they count.

with quarters as (

    select * from {{ ref('int_quarters') }}

),

states as (

    select * from {{ ref('int_deal_states') }}

),

deals as (

    select * from {{ ref('fct_opportunities') }}

),

first_amounts as (

    select distinct on (opportunity_id)
        opportunity_id,
        amount_usd
    from {{ ref('stg_crm__opportunity_history') }}
    where field = 'amount'
    order by opportunity_id, changed_at

),

paired as (

    select
        quarters.quarter_start,
        at_end.opportunity_id,
        deals.created_date >= quarters.quarter_start as is_new,
        coalesce(
            not at_start.is_closed
            and at_start.close_date between quarters.quarter_start and quarters.quarter_end,
            false
        ) as in_at_start,
        coalesce(
            not at_end.is_closed
            and at_end.close_date between quarters.quarter_start and quarters.quarter_end,
            false
        ) as in_at_end,
        at_end.is_closed and at_end.stage_entered_date >= quarters.quarter_start as closed_in_quarter,
        at_end.stage as end_stage,
        coalesce(
            case
                when at_start.opportunity_id is not null then at_start.amount_usd
                else first_amounts.amount_usd
            end,
            0
        ) as entry_usd,
        coalesce(at_end.amount_usd, 0) as exit_usd
    from quarters
    inner join states as at_end
        on quarters.cutoff_date = at_end.snapshot_date
    inner join deals
        on at_end.opportunity_id = deals.opportunity_id
    left join states as at_start
        on
            quarters.quarter_start = at_start.snapshot_date
            and at_end.opportunity_id = at_start.opportunity_id
    left join first_amounts
        on at_end.opportunity_id = first_amounts.opportunity_id

),

classified as (

    select
        quarter_start,
        opportunity_id,
        entry_usd,
        exit_usd,
        case
            when in_at_start then 'start'
            when is_new then 'created'
            else 'moved_in'
        end as entry_category,
        case
            when in_at_end then 'end'
            when closed_in_quarter then end_stage
            else 'moved_out'
        end as exit_category
    from paired
    where in_at_start or in_at_end or closed_in_quarter

),

movements as (

    select
        quarter_start,
        opportunity_id,
        entry_category as category,
        entry_usd as amount_usd
    from classified

    union all

    select
        quarter_start,
        opportunity_id,
        'increased' as category,
        exit_usd - entry_usd as amount_usd
    from classified
    where exit_usd > entry_usd

    union all

    select
        quarter_start,
        opportunity_id,
        'decreased' as category,
        entry_usd - exit_usd as amount_usd
    from classified
    where exit_usd < entry_usd

    union all

    select
        quarter_start,
        opportunity_id,
        exit_category as category,
        exit_usd as amount_usd
    from classified

)

select
    movements.quarter_start,
    movements.opportunity_id,
    deals.account_id,
    deals.owner_id,
    deals.rep_name,
    deals.segment,
    deals.lead_source,
    movements.category,
    movements.amount_usd
from movements
inner join deals
    on movements.opportunity_id = deals.opportunity_id

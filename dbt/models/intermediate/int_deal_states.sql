-- Each deal as it stood before the start of each snapshot day: every quarter start, the day
-- after the as-of date (today's state), and each quarter's forecast points. Built from the CRM's
-- change history.
{{ config(materialized='table') }}

with snapshots as (

    select quarter_start as snapshot_date from {{ ref('int_quarters') }}
    union
    select {{ as_of_date() }} + 1 as snapshot_date
    union
    -- The days quarter-end forecasts are made on.
    select point_date as snapshot_date from {{ ref('int_quarter_points') }}

),

deals as (

    select * from {{ ref('fct_opportunities') }}

),

stages as (

    select * from {{ ref('stg_crm__opportunity_stage_history') }}

),

changes as (

    select * from {{ ref('stg_crm__opportunity_history') }}

),

existing as (

    select
        snapshots.snapshot_date,
        deals.opportunity_id,
        deals.created_date
    from snapshots
    inner join deals
        on snapshots.snapshot_date > deals.created_date

),

stage_at as (

    select distinct on (existing.snapshot_date, existing.opportunity_id)
        existing.snapshot_date,
        existing.opportunity_id,
        stages.stage,
        {{ utc_date('stages.entered_at') }} as stage_entered_date
    from existing
    inner join stages
        on
            existing.opportunity_id = stages.opportunity_id
            and {{ utc_date('stages.entered_at') }} < existing.snapshot_date
    order by existing.snapshot_date asc, existing.opportunity_id asc, stages.entered_at desc, stages.stage asc

),

latest_changes as (

    select distinct on (existing.snapshot_date, existing.opportunity_id, changes.field)
        existing.snapshot_date,
        existing.opportunity_id,
        changes.field,
        changes.amount_usd,
        changes.close_date
    from existing
    inner join changes
        on
            existing.opportunity_id = changes.opportunity_id
            and {{ utc_date('changes.changed_at') }} < existing.snapshot_date
    order by existing.snapshot_date asc, existing.opportunity_id asc, changes.field asc, changes.changed_at desc

)

select
    stage_at.snapshot_date,
    stage_at.opportunity_id,
    stage_at.stage,
    stage_at.stage_entered_date,
    stage_at.stage in ('won', 'lost') as is_closed,
    amounts.amount_usd,
    close_dates.close_date
from stage_at
left join latest_changes as amounts
    on
        stage_at.snapshot_date = amounts.snapshot_date
        and stage_at.opportunity_id = amounts.opportunity_id
        and amounts.field = 'amount'
left join latest_changes as close_dates
    on
        stage_at.snapshot_date = close_dates.snapshot_date
        and stage_at.opportunity_id = close_dates.opportunity_id
        and close_dates.field = 'close_date'

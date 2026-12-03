-- The target per rep and quarter: the CRM's seeded target, fixed (owner, 2026-12-02: targets are
-- not edited on the dashboard). A rep counts in a quarter if they have a seeded target for it or
-- are still active; with no seeded target there is no target, not an invented one.
{{ config(materialized='view') }}

with quarters as (

    select * from {{ ref('int_quarters') }}

),

reps as (

    select * from {{ ref('dim_reps') }}

),

seeded as (

    select * from {{ ref('stg_crm__sales_targets') }}

)

select
    quarters.quarter_start,
    reps.rep_id,
    reps.name as rep_name,
    reps.team,
    seeded.target_usd as seeded_target_usd,
    seeded.target_usd
from quarters
cross join reps
left join seeded
    on
        quarters.quarter_start = seeded.quarter_start
        and reps.rep_id = seeded.owner_id
where reps.active or seeded.owner_id is not null

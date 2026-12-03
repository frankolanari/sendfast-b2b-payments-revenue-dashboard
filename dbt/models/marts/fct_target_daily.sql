-- The target in force per rep and day, so any period has a target: each month is a third of its
-- quarter's, spread evenly over the month's days. A whole month, quarter or year adds up exactly.
{{ config(materialized='view') }}

with targets as (

    select * from {{ ref('fct_sales_targets') }}

),

spread as (

    select * from {{ ref('int_quarter_days') }}

)

select
    spread.date_day,
    spread.month_start,
    spread.quarter_start,
    targets.rep_id,
    targets.rep_name,
    targets.team,
    cast(targets.target_usd as numeric) / (3 * spread.days_in_month) as target_usd,
    cast(targets.seeded_target_usd as numeric) / (3 * spread.days_in_month) as seeded_target_usd
from spread
inner join targets
    on spread.quarter_start = targets.quarter_start

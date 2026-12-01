-- The days a quarter-end forecast is made on, for every quarter: its start (0 days in), and
-- "today" (as many days in as the as-of date's quarter is today, at most to the quarter's end).
-- Deals are taken as they stood before the point's day (docs/proposals/2026-12-01-quarter-end-forecast.md).
{{ config(materialized='table') }}

with quarters as (

    select * from {{ ref('int_quarters') }}

),

offsets as (

    select
        'start' as forecast_point,
        0 as days_in
    union all
    select
        'today' as forecast_point,
        {{ as_of_date() }} + 1 - {{ quarter_of(as_of_date()) }} as days_in

)

select
    quarters.quarter_start,
    quarters.quarter_end,
    offsets.forecast_point,
    offsets.days_in,
    least(quarters.quarter_start + offsets.days_in, quarters.quarter_end + 1) as point_date
from quarters
cross join offsets

-- Every day of the reported quarters, with the length of its month. A table, so queries over it
-- are planned with real row counts.
{{ config(materialized='table') }}

with days as (

    select
        quarters.quarter_start,
        cast(day_list.day as date) as date_day,
        cast(date_trunc('month', day_list.day) as date) as month_start
    from {{ ref('int_quarters') }} as quarters
    cross join lateral generate_series(
        cast(quarters.quarter_start as timestamp),
        cast(quarters.quarter_end as timestamp),
        interval '1 day'
    ) as day_list (day)

)

select
    quarter_start,
    date_day,
    month_start,
    count(*) over (partition by month_start) as days_in_month
from days

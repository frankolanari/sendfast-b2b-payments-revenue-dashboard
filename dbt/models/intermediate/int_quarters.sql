-- The quarters sales metrics cover, up to the one containing the as-of date.
-- A table, so the database knows how few rows it has.
-- cutoff_date: "the state at the end of the quarter" is the state before this day.
{{ config(materialized='table') }}

with quarters as (

    select cast(quarter_start as date) as quarter_start
    from generate_series(
        cast('{{ var("first_quarter_start") }}' as timestamp),
        cast({{ quarter_of(as_of_date()) }} as timestamp),
        interval '3 months'
    ) as series (quarter_start)

),

bounded as (

    select
        quarter_start,
        cast(quarter_start + interval '3 months' as date) as next_quarter_start
    from quarters

)

select
    quarter_start,
    next_quarter_start - 1 as quarter_end,
    least(next_quarter_start, {{ as_of_date() }} + 1) as cutoff_date,
    next_quarter_start - 1 <= {{ as_of_date() }} as is_complete
from bounded

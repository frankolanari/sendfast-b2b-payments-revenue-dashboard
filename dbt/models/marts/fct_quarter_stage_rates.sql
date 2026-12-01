-- Each stage's chance of winning by quarter end, for the forecast made at each quarter's points:
-- of the deals open in the stage and due, the same number of days into each of up to 4 earlier
-- quarters, the share won with a close date in their quarter. Measured on every deal. A quarter
-- with no earlier quarter has no rows (docs/proposals/2026-12-01-quarter-end-forecast.md).

with points as (

    select * from {{ ref('int_quarter_points') }}

),

stage_list as (

    select
        stage,
        stage_rank
    from {{ ref('dim_stages') }}
    where is_open_stage

),

basis as (

    select
        points.quarter_start,
        points.forecast_point,
        earlier.quarter_start as basis_quarter_start
    from points
    inner join points as earlier
        on
            points.forecast_point = earlier.forecast_point
            and points.quarter_start > earlier.quarter_start
            and cast(points.quarter_start - interval '12 months' as date) <= earlier.quarter_start

),

used as (

    select
        quarter_start,
        forecast_point,
        count(*) as quarters_used,
        min(basis_quarter_start) as first_basis_quarter_start,
        max(basis_quarter_start) as last_basis_quarter_start
    from basis
    group by quarter_start, forecast_point

),

due as (

    select * from {{ ref('fct_quarter_forecast_deals') }}
    where part = 'due'

)

select
    used.quarter_start,
    used.forecast_point,
    stage_list.stage,
    stage_list.stage_rank,
    used.quarters_used,
    used.first_basis_quarter_start,
    used.last_basis_quarter_start,
    count(due.opportunity_id) as due_deals,
    count(due.opportunity_id) filter (where due.is_won_in_quarter) as won_deals,
    cast(count(due.opportunity_id) filter (where due.is_won_in_quarter) as numeric)
    / nullif(count(due.opportunity_id), 0) as rate
from used
cross join stage_list
inner join basis
    on
        used.quarter_start = basis.quarter_start
        and used.forecast_point = basis.forecast_point
left join due
    on
        basis.basis_quarter_start = due.quarter_start
        and basis.forecast_point = due.forecast_point
        and stage_list.stage = due.stage_at_point
group by
    used.quarter_start,
    used.forecast_point,
    stage_list.stage,
    stage_list.stage_rank,
    used.quarters_used,
    used.first_basis_quarter_start,
    used.last_basis_quarter_start

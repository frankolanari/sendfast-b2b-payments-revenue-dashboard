-- A rep's daily targets add back to the quarter's target, to the cent.
with daily as (
    select
        rep_id,
        quarter_start,
        sum(target_usd) as target_usd
    from {{ ref('fct_target_daily') }}
    group by rep_id, quarter_start
)
select daily.rep_id, daily.quarter_start
from daily
inner join {{ ref('fct_sales_targets') }} as quarterly
    on daily.rep_id = quarterly.rep_id and daily.quarter_start = quarterly.quarter_start
where abs(daily.target_usd - quarterly.target_usd) >= 0.005

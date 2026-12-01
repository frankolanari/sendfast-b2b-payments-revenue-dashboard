-- name: Past forecasts against actual
-- collection: Overview
-- display: table
-- params: [segment, lead_source, owner_id]
-- description: Completed quarters: the weighted forecast made at the quarter's start against what was then won, and its accuracy.
with forecast as (
    select quarter_start, sum(weighted_at_start_usd) as forecast_at_start_usd
    from analytics.fct_deal_quarters
    where is_complete
  [[ and segment = {{segment}} ]]
  [[ and lead_source = {{lead_source}} ]]
  [[ and owner_id = {{owner_id}} ]]
    group by quarter_start
),
quarters as (
    select
        f.quarter_start,
        f.forecast_at_start_usd,
        coalesce(sum(d.won_usd), 0) as won_usd,
        coalesce(sum(d.won_usd), 0) / nullif(f.forecast_at_start_usd, 0) - 1 as miss_share
    from forecast as f
    left join (
        select *
        from analytics.fct_deal_forecast
        where is_won
          [[ and segment = {{segment}} ]]
          [[ and lead_source = {{lead_source}} ]]
          [[ and owner_id = {{owner_id}} ]]
    ) as d
        on d.close_date >= f.quarter_start and d.close_date < f.quarter_start + interval '3 months'
    group by f.quarter_start, f.forecast_at_start_usd
)
select
    quarter_start,
    forecast_at_start_usd,
    won_usd,
    miss_share,
    analytics.forecast_accuracy(forecast_at_start_usd, won_usd) as accuracy,
    count(miss_share) over () as quarters,
    min(miss_share) over () as lowest_miss,
    max(miss_share) over () as highest_miss,
    count(*) filter (where miss_share < 0) over () as quarters_below,
    -max(miss_share) filter (where miss_share < 0) over () as smallest_shortfall,
    -min(miss_share) filter (where miss_share < 0) over () as largest_shortfall
from quarters
order by quarter_start

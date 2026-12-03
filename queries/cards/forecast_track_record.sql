-- name: Past forecasts against actual
-- collection: Overview
-- display: table
-- params: [segment, lead_source, owner_id]
-- description: Completed quarters: the weighted forecast and the quarter-end forecast, each made at the quarter's start, against what was then won, with each one's accuracy.
with forecast as (
    select quarter_start, sum(weighted_at_start_usd) as forecast_at_start_usd
    from analytics.fct_deal_quarters
    where is_complete
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
    group by quarter_start
),
quarter_end as (
    -- The quarter-end forecast made on the quarter's first day (none for the first quarter).
    select r.quarter_start, coalesce(sum(f.value_usd), 0) as quarter_forecast_usd
    from (select distinct quarter_start from analytics.fct_quarter_stage_rates where forecast_point = 'start') as r
    left join analytics.fct_quarter_forecast as f
        on f.quarter_start = r.quarter_start and f.forecast_point = 'start'
      [[ and f.segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and f.lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and f.owner_id = any(string_to_array({{owner_id}}, ',')) ]]
    group by r.quarter_start
),
quarters as (
    select
        f.quarter_start,
        f.forecast_at_start_usd,
        e.quarter_forecast_usd,
        coalesce(sum(d.won_usd), 0) as won_usd,
        coalesce(sum(d.won_usd), 0) / nullif(f.forecast_at_start_usd, 0) - 1 as miss_share
    from forecast as f
    left join quarter_end as e on f.quarter_start = e.quarter_start
    left join (
        select *
        from analytics.fct_deal_forecast
        where is_won
          [[ and segment = any(string_to_array({{segment}}, ',')) ]]
          [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
          [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
    ) as d
        on d.close_date >= f.quarter_start and d.close_date < f.quarter_start + interval '3 months'
    group by f.quarter_start, f.forecast_at_start_usd, e.quarter_forecast_usd
),
scored as (
    select
        *,
        analytics.forecast_accuracy(forecast_at_start_usd, won_usd) as accuracy,
        analytics.forecast_accuracy(quarter_forecast_usd, won_usd) as quarter_accuracy
    from quarters
)
select
    quarter_start,
    forecast_at_start_usd,
    won_usd,
    miss_share,
    accuracy,
    quarter_forecast_usd,
    quarter_accuracy,
    -- Which way each forecast missed: it ran high when above the actual.
    case
        when forecast_at_start_usd > won_usd then 'high'
        when forecast_at_start_usd < won_usd then 'low'
    end as weighted_ran,
    case
        when quarter_forecast_usd > won_usd then 'high'
        when quarter_forecast_usd < won_usd then 'low'
    end as quarter_ran,
    count(miss_share) over () as quarters,
    min(miss_share) over () as lowest_miss,
    max(miss_share) over () as highest_miss,
    count(*) filter (where miss_share < 0) over () as quarters_below,
    -max(miss_share) filter (where miss_share < 0) over () as smallest_shortfall,
    -min(miss_share) filter (where miss_share < 0) over () as largest_shortfall,
    -- Both methods over the same quarters: those with a quarter-end forecast and an actual.
    count(*) filter (where quarter_accuracy is not null and accuracy is not null) over ()
        as compared_quarters,
    avg(accuracy) filter (where quarter_accuracy is not null and accuracy is not null) over ()
        as average_accuracy,
    avg(quarter_accuracy) filter (where quarter_accuracy is not null and accuracy is not null)
        over () as average_quarter_accuracy,
    count(*) filter (
        where quarter_accuracy is not null and accuracy is not null and quarter_accuracy > accuracy
    ) over () as quarter_closer
from scored
order by quarter_start

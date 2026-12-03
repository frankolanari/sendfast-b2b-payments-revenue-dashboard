-- name: Sales against target
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Won, target, weighted forecast and coverage for deals due in the period, with the coverage needed at the last 12 months' win rate. Targets exist per rep, so they are empty under a segment or lead source filter.
with deals as (
    select *
    from analytics.fct_deal_forecast
    where close_date is not null
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
sales as (
    select
        coalesce(sum(won_usd), 0) as won_usd,
        count(*) filter (where is_won) as won_deals,
        coalesce(sum(weighted_usd), 0) as weighted_usd,
        coalesce(sum(due_usd), 0) as open_usd,
        count(*) filter (where is_due) as open_deals,
        coalesce(sum(amount_usd) filter (where is_past_due), 0) as overdue_usd,
        count(*) filter (where is_past_due) as overdue_deals
    from deals
),
rate as (
    -- The win rate of the 12 months to the as-of date, whatever the period: what coverage
    -- needs to be judged against.
    select
        count(*) as closed_12m,
        avg(win_value) as win_rate_12m
    from analytics.fct_deal_forecast
    where is_closed
      and close_date > as_of_date - interval '12 months'
      and close_date <= as_of_date
      [[ and segment = any(string_to_array({{segment}}, ',')) ]]
      [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
      [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
),
target as (
    -- Ratios divide by the unrounded target (nine places removes division noise); cents are
    -- for display, in the final select.
    select
        round(sum(target_usd), 9) as target_usd,
        round(sum(seeded_target_usd), 9) as seeded_target_usd
    from analytics.fct_target_daily
    where 1 = 1
      [[ and date_day >= {{date_from}} ]]
      [[ and date_day <= {{date_to}} ]]
      [[ and rep_id = any(string_to_array({{owner_id}}, ',')) ]]
  [[ and cast({{segment}} as text) is null ]]
  [[ and cast({{lead_source}} as text) is null ]]
)
select
    s.won_usd,
    s.won_deals,
    s.weighted_usd,
    s.won_usd + s.weighted_usd as forecast_usd,
    s.open_usd,
    s.open_deals,
    s.overdue_usd,
    s.overdue_deals,
    round(t.target_usd, 2) as target_usd,
    analytics.attainment(s.won_usd, t.target_usd) as attainment,
    analytics.attainment(s.won_usd + s.weighted_usd, t.target_usd) as forecast_attainment,
    analytics.coverage(s.open_usd, t.target_usd, s.won_usd) as coverage,
    s.won_usd >= t.target_usd as is_target_met,
    round(analytics.left_to_win(t.target_usd, s.won_usd), 2) as remaining_usd,
    round(s.won_usd + s.weighted_usd - t.target_usd, 2) as forecast_gap_usd,
    round(s.won_usd - t.target_usd, 2) as won_gap_usd,
    round(case when t.target_usd is not null then greatest(s.open_usd - analytics.left_to_win(t.target_usd, s.won_usd), 0) end, 2) as excess_usd,
    round(case when t.target_usd is not null then greatest(analytics.left_to_win(t.target_usd, s.won_usd) - s.open_usd, 0) end, 2) as shortfall_usd,
    round(t.seeded_target_usd, 2) as seeded_target_usd,
    analytics.coverage(s.open_usd, t.seeded_target_usd, s.won_usd) as seeded_coverage,
    r.closed_12m,
    r.win_rate_12m,
    analytics.coverage_needed(r.win_rate_12m) as coverage_needed
from sales as s
cross join target as t
cross join rate as r

-- name: Sales against target
-- collection: Overview
-- display: table
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Won, target, forecast and coverage for deals due in the period. Targets exist per rep, so they are empty under a segment or lead source filter.
with deals as (
    select *
    from analytics.fct_deal_forecast
    where close_date is not null
      [[ and close_date >= {{date_from}} ]]
      [[ and close_date <= {{date_to}} ]]
  [[ and segment = {{segment}} ]]
  [[ and lead_source = {{lead_source}} ]]
  [[ and owner_id = {{owner_id}} ]]
),
sales as (
    select
        coalesce(sum(won_usd), 0) as won_usd,
        count(*) filter (where is_won) as won_deals,
        coalesce(sum(weighted_usd), 0) as weighted_usd,
        coalesce(sum(amount_usd) filter (where is_due), 0) as open_usd,
        count(*) filter (where is_due) as open_deals,
        coalesce(sum(amount_usd) filter (where is_past_due), 0) as overdue_usd,
        count(*) filter (where is_past_due) as overdue_deals
    from deals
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
      [[ and rep_id = {{owner_id}} ]]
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
    s.won_usd / nullif(t.target_usd, 0) as attainment,
    (s.won_usd + s.weighted_usd) / nullif(t.target_usd, 0) as forecast_attainment,
    s.open_usd / nullif(greatest(t.target_usd - s.won_usd, 0), 0) as coverage,
    s.won_usd >= t.target_usd as is_target_met,
    round(case when t.target_usd is not null then greatest(t.target_usd - s.won_usd, 0) end, 2) as remaining_usd,
    round(s.won_usd + s.weighted_usd - t.target_usd, 2) as forecast_gap_usd,
    round(s.won_usd - t.target_usd, 2) as won_gap_usd,
    round(case when t.target_usd is not null then greatest(s.open_usd - greatest(t.target_usd - s.won_usd, 0), 0) end, 2) as excess_usd,
    round(case when t.target_usd is not null then greatest(greatest(t.target_usd - s.won_usd, 0) - s.open_usd, 0) end, 2) as shortfall_usd,
    round(t.seeded_target_usd, 2) as seeded_target_usd,
    s.open_usd / nullif(greatest(t.seeded_target_usd - s.won_usd, 0), 0) as seeded_coverage
from sales as s
cross join target as t

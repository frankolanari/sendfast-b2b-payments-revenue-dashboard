-- name: Target settings
-- collection: Team
-- display: table
-- params: [quarter_start, owner_id]
-- required: [quarter_start]
-- description: Per rep for one quarter: team baseline, adjustment and the target in force.
select
    rep_id,
    rep_name,
    team,
    team_average_won_usd,
    growth_pct,
    baseline_usd,
    baseline_source,
    baseline_set_for_quarter,
    adjustment_usd,
    is_adjustment_edited,
    adjustment_set_for_quarter,
    seeded_target_usd,
    target_usd
from analytics.fct_sales_targets
where quarter_start = {{quarter_start}}
  [[ and rep_id = {{owner_id}} ]]
  and target_usd is not null
order by team, rep_name

-- The target in force per rep and quarter. A view, so an edit shows at once.
--   target = team baseline + the rep's adjustment (never below zero)
-- Baseline: the amount or growth set in the dashboard, else the default growth on the team's
-- recent average. Adjustment: the one set in the dashboard, else the gap between the CRM's seeded
-- target and the default baseline. With no edits, target = seeded target.
{{ config(materialized='view') }}

with basis as (

    select * from {{ ref('int_target_basis') }}

),

edits as (

    select * from {{ source('app', 'sales_targets') }}

),

defaulted as (

    select
        basis.*,
        {{ round_target('basis.team_average_won_usd * (1 + ' ~ var('target_growth_pct') ~ ')') }}
            as default_baseline_usd
    from basis

),

resolved as (

    select
        defaulted.*,
        team_edits.baseline_usd as edited_baseline_usd,
        team_edits.growth_pct as edited_growth_pct,
        rep_edits.adjustment_usd as edited_adjustment_usd,
        team_edits.subject_id is not null as is_baseline_edited,
        coalesce(
            team_edits.baseline_usd,
            case
                when team_edits.growth_pct is not null
                    then {{ round_target('defaulted.team_average_won_usd * (1 + team_edits.growth_pct)') }}
            end,
            defaulted.default_baseline_usd
        ) as baseline_usd,
        coalesce(
            rep_edits.adjustment_usd,
            defaulted.seeded_target_usd - defaulted.default_baseline_usd,
            0
        ) as adjustment_usd
    from defaulted
    left join edits as team_edits
        on
            defaulted.quarter_start = team_edits.quarter_start
            and defaulted.team = team_edits.subject_id
            and team_edits.scope = 'team'
    left join edits as rep_edits
        on
            defaulted.quarter_start = rep_edits.quarter_start
            and defaulted.rep_id = rep_edits.subject_id
            and rep_edits.scope = 'rep'

)

select
    quarter_start,
    rep_id,
    rep_name,
    team,
    team_reps,
    team_average_won_usd,
    case
        when edited_baseline_usd is not null then null
        else coalesce(edited_growth_pct, {{ var('target_growth_pct') }})
    end as growth_pct,
    default_baseline_usd,
    baseline_usd,
    case
        when edited_baseline_usd is not null then 'amount'
        when edited_growth_pct is not null then 'growth'
        else 'default'
    end as baseline_source,
    adjustment_usd,
    edited_adjustment_usd is not null as is_adjustment_edited,
    seeded_target_usd,
    -- No seeded target and nothing set in the dashboard means no target, not an invented one.
    case
        when seeded_target_usd is not null or is_baseline_edited or edited_adjustment_usd is not null
            then greatest(baseline_usd + adjustment_usd, 0)
    end as target_usd,
    is_baseline_edited or edited_adjustment_usd is not null as is_edited
from resolved

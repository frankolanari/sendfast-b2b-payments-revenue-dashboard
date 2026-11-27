-- Per rep and quarter: the CRM's seeded target, and the team's average won per rep per quarter
-- over the four quarters before. A rep counts in a quarter if they have a seeded target for it
-- or are still active.
{{ config(materialized='table') }}

with quarters as (

    select * from {{ ref('int_quarters') }}

),

reps as (

    select * from {{ ref('dim_reps') }}

),

seeded as (

    select * from {{ ref('stg_crm__sales_targets') }}

),

won as (

    select
        owner_id,
        close_date,
        coalesce(amount_usd, 0) as amount_usd
    from {{ ref('fct_opportunities') }}
    where is_won

),

members as (

    select
        quarters.quarter_start,
        reps.rep_id,
        reps.name as rep_name,
        reps.team,
        seeded.target_usd as seeded_target_usd
    from quarters
    cross join reps
    left join seeded
        on
            quarters.quarter_start = seeded.quarter_start
            and reps.rep_id = seeded.owner_id
    where reps.active or seeded.owner_id is not null

),

recent as (

    select
        members.quarter_start,
        members.team,
        sum(won.amount_usd) as won_usd
    from members
    inner join won
        on
            members.rep_id = won.owner_id
            and won.close_date >= cast(members.quarter_start - interval '12 months' as date)
            and members.quarter_start > won.close_date
    group by members.quarter_start, members.team

),

teams as (

    select
        quarter_start,
        team,
        count(*) as team_reps
    from members
    group by quarter_start, team

)

select
    members.quarter_start,
    members.rep_id,
    members.rep_name,
    members.team,
    members.seeded_target_usd,
    teams.team_reps,
    coalesce(recent.won_usd, 0) / (4 * teams.team_reps) as team_average_won_usd
from members
inner join teams
    on
        members.quarter_start = teams.quarter_start
        and members.team is not distinct from teams.team
left join recent
    on
        members.quarter_start = recent.quarter_start
        and members.team is not distinct from recent.team

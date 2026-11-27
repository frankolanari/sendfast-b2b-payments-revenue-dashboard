-- One row per deal with what it counts as today: won, expected (weighted by its stage's
-- probability) or overdue, plus the checks a manager acts on. Sales figures for any period are
-- sums of these rows by close date.

with deals as (

    select * from {{ ref('fct_opportunities') }}

),

accounts as (

    select
        account_id,
        name as account_name
    from {{ ref('dim_accounts') }}

),

probability as (

    select
        stage,
        probability
    from {{ ref('fct_stage_probability') }}
    where snapshot_date = {{ as_of_date() }} + 1

),

moves as (

    -- Times the close date was changed after the deal was created.
    select
        opportunity_id,
        count(*) - 1 as close_date_moves
    from {{ ref('stg_crm__opportunity_history') }}
    where field = 'close_date'
    group by opportunity_id

)

select
    {{ as_of_date() }} as as_of_date,
    deals.opportunity_id,
    deals.account_id,
    accounts.account_name,
    deals.owner_id,
    deals.rep_name,
    deals.rep_team,
    deals.segment,
    deals.lead_source,
    deals.stage,
    deals.created_date,
    deals.close_date,
    deals.amount_usd,
    deals.sales_cycle_days,
    deals.is_closed,
    deals.is_won,
    deals.is_open,
    deals.is_past_due,
    deals.is_open and not deals.is_past_due as is_due,
    case when deals.is_won then coalesce(deals.amount_usd, 0) else 0 end as won_usd,
    case
        when deals.is_open and not deals.is_past_due
            then coalesce(deals.amount_usd, 0) * coalesce(probability.probability, 0)
        else 0
    end as weighted_usd,
    coalesce(moves.close_date_moves, 0) as close_date_moves,
    -- A clean open deal has what a manager needs to trust it.
    case
        when deals.is_open
            then deals.amount_usd is not null and deals.lead_source != 'unknown' and not deals.is_past_due
    end as is_clean
from deals
left join accounts
    on deals.account_id = accounts.account_id
left join probability
    on deals.stage = probability.stage
left join moves
    on deals.opportunity_id = moves.opportunity_id

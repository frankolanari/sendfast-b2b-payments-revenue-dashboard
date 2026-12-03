-- One row per opportunity, current state. Excluded accounts are left out.

with opportunities as (

    select * from {{ ref('stg_crm__opportunities') }}

),

accounts as (

    select * from {{ ref('dim_accounts') }}

),

furthest as (

    -- How far each deal got: the highest funnel rank among the stages it entered.
    select
        transitions.opportunity_id,
        max(stage_ranks.stage_rank) as furthest_stage_rank
    from {{ ref('int_opportunity_stage_transitions') }} as transitions
    inner join {{ ref('dim_stages') }} as stage_ranks
        on transitions.stage = stage_ranks.stage
    group by transitions.opportunity_id

),

payment_days as (

    -- The days each CRM account made a succeeded payment (accounts the ledger can be tied to).
    select distinct
        crm_account_id as account_id,
        txn_date
    from {{ ref('int_transactions_enriched') }}
    where status = 'succeeded' and crm_account_id is not null

),

reps as (

    select * from {{ ref('dim_reps') }}

),

dated as (

    select
        opportunities.opportunity_id,
        opportunities.account_id,
        opportunities.owner_id,
        accounts.segment,
        accounts.industry,
        reps.name as rep_name,
        reps.team as rep_team,
        coalesce(opportunities.lead_source, 'unknown') as lead_source,
        opportunities.amount_usd,
        opportunities.created_at,
        {{ utc_date('opportunities.created_at') }} as created_date,
        opportunities.close_date,
        opportunities.stage,
        opportunities.is_closed,
        opportunities.is_won,
        furthest.furthest_stage_rank
    from opportunities
    left join reps
        on opportunities.owner_id = reps.rep_id
    left join furthest
        on opportunities.opportunity_id = furthest.opportunity_id
    inner join accounts
        on opportunities.account_id = accounts.account_id
    where not accounts.is_excluded

),

first_payments as (

    -- A won deal is activated once its account pays on or after the day it was won (owner,
    -- 2026-12-01): the last step of the funnel.
    select
        dated.opportunity_id,
        min(payment_days.txn_date) as first_payment_date
    from dated
    inner join payment_days
        on
            dated.account_id = payment_days.account_id
            and dated.close_date <= payment_days.txn_date
    where dated.is_won
    group by dated.opportunity_id

),

flagged as (

    select
        dated.*,
        first_payments.first_payment_date,
        case
            when dated.is_closed and dated.close_date >= dated.created_date
                then dated.close_date - dated.created_date
        end as sales_cycle_days,
        not dated.is_closed and dated.close_date < {{ as_of_date() }} as is_past_due
    from dated
    left join first_payments
        on dated.opportunity_id = first_payments.opportunity_id

)

select
    opportunity_id,
    account_id,
    owner_id,
    segment,
    industry,
    rep_name,
    rep_team,
    lead_source,
    amount_usd,
    created_at,
    created_date,
    close_date,
    stage,
    is_closed,
    is_won,
    furthest_stage_rank,
    case when is_won then 'won' when is_closed then 'lost' else 'open' end as outcome,
    close_date < created_date as has_invalid_close_date,
    sales_cycle_days,
    not is_closed as is_open,
    is_past_due,
    first_payment_date,
    first_payment_date is not null as is_activated,
    first_payment_date - close_date as days_to_first_payment,
    -- Row-level rules, written once (D7). A win rate is the average of win_value (open deals are
    -- not counted); won_amount_usd and won_cycle_days are empty unless the deal was won.
    case when is_won then 1.0 when is_closed then 0.0 end as win_value,
    case when is_won then amount_usd end as won_amount_usd,
    case when is_won then sales_cycle_days end as won_cycle_days,
    -- Open and not past due: what the pipeline and the forecast count.
    not is_closed and not is_past_due as is_due,
    case when not is_closed and not is_past_due then coalesce(amount_usd, 0) else 0 end as due_usd,
    -- Pipeline ageing, as of the as-of date: open deals only.
    case when not is_closed then {{ as_of_date() }} - created_date end as age_days,
    case
        when is_closed then null
        when {{ as_of_date() }} - created_date <= 30 then '0-30 days'
        when {{ as_of_date() }} - created_date <= 60 then '31-60 days'
        when {{ as_of_date() }} - created_date <= 90 then '61-90 days'
        else 'Over 90 days'
    end as age_bucket
from flagged

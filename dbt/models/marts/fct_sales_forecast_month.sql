-- Won, open and weighted pipeline by close month and owner. Weighted uses today's stage
-- probabilities; open deals whose close date has passed are overdue and kept out of the forecast.

with deals as (

    select * from {{ ref('fct_opportunities') }}

),

probability as (

    select
        stage,
        probability
    from {{ ref('fct_stage_probability') }}
    where snapshot_date = {{ as_of_date() }} + 1

),

valued as (

    select
        {{ month_of('deals.close_date') }} as close_month,
        {{ quarter_of('deals.close_date') }} as quarter_start,
        deals.owner_id,
        deals.rep_name,
        deals.rep_team,
        deals.segment,
        deals.lead_source,
        deals.is_won,
        deals.is_open and not deals.is_past_due as is_due,
        deals.is_past_due,
        coalesce(deals.amount_usd, 0) as amount_usd,
        coalesce(probability.probability, 0) as probability
    from deals
    left join probability
        on deals.stage = probability.stage
    where deals.close_date is not null

)

select
    close_month,
    quarter_start,
    owner_id,
    rep_name,
    rep_team,
    segment,
    lead_source,
    coalesce(sum(amount_usd) filter (where is_won), 0) as won_usd,
    count(*) filter (where is_won) as won_deals,
    coalesce(sum(amount_usd) filter (where is_due), 0) as open_usd,
    count(*) filter (where is_due) as open_deals,
    coalesce(sum(amount_usd * probability) filter (where is_due), 0) as weighted_usd,
    coalesce(sum(amount_usd) filter (where is_past_due), 0) as overdue_usd,
    count(*) filter (where is_past_due) as overdue_deals
from valued
group by close_month, quarter_start, owner_id, rep_name, rep_team, segment, lead_source

-- The last value in a deal's change history is the deal's current value (Stage 7B).
-- Passes when the CRM can't provide history (the table is then empty).
with latest as (
    select distinct on (opportunity_id, field)
        opportunity_id,
        field,
        amount_usd,
        close_date
    from {{ ref('stg_crm__opportunity_history') }}
    order by opportunity_id, field, changed_at desc
)
select latest.opportunity_id, latest.field
from latest
inner join {{ ref('stg_crm__opportunities') }} as deals
    on latest.opportunity_id = deals.opportunity_id
where
    (latest.field = 'amount' and latest.amount_usd is distinct from deals.amount_usd)
    or (latest.field = 'close_date' and latest.close_date is distinct from deals.close_date)

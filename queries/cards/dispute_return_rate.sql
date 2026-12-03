-- name: Dispute and return rate
-- collection: Risk
-- display: scalar
-- params: [date_from, date_to, segment, corridor, owner_id]
-- description: Disputes plus returns opened in the period / succeeded transactions in the period.
-- viz: {column_settings: {'["name","dispute_return_rate"]': {number_style: percent, decimals: 2}}}
select
    analytics.dispute_rate(
        sum(d.disputes_opened + d.returns_opened), sum(d.succeeded_count)
    ) as dispute_return_rate
from analytics.fct_account_daily as d
inner join analytics.dim_accounts as a on d.account_id = a.account_id
where 1 = 1
  [[ and d.activity_date >= {{date_from}} ]]
  [[ and d.activity_date <= {{date_to}} ]]
  [[ and a.segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and d.corridor = any(string_to_array({{corridor}}, ',')) ]]
  [[ and a.owner_id = any(string_to_array({{owner_id}}, ',')) ]]

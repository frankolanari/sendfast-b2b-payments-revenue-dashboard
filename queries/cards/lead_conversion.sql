-- name: Lead conversion
-- collection: Pipeline
-- display: scalar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Share of leads created in the period that became an opportunity.
-- viz: {column_settings: {'["name","conversion_rate"]': {number_style: percent, decimals: 1}}}
select
    avg(converted_value) as conversion_rate,
    count(*) as leads
from analytics.fct_leads_funnel
where 1 = 1
  [[ and created_date >= {{date_from}} ]]
  [[ and created_date <= {{date_to}} ]]
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]

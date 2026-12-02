-- name: Win rate
-- collection: Pipeline
-- display: scalar
-- params: [date_from, date_to, segment, lead_source, owner_id]
-- description: Won / closed opportunities with close_date in the period.
-- viz: {column_settings: {'["name","win_rate"]': {number_style: percent, decimals: 1}}}
select avg(win_value) as win_rate
from analytics.fct_opportunities
where is_closed
  [[ and close_date >= {{date_from}} ]]
  [[ and close_date <= {{date_to}} ]]
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]

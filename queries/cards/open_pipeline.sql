-- name: Open pipeline (USD)
-- collection: Pipeline
-- display: scalar
-- params: [segment, lead_source, owner_id]
-- description: Sum of amount_usd of opportunities open as of 2026-10-31, and the part past its close date.
select
    coalesce(sum(amount_usd), 0) as open_pipeline_usd,
    coalesce(sum(amount_usd) filter (where is_past_due), 0) as past_due_pipeline_usd,
    count(*) filter (where is_past_due) as past_due_deals
from analytics.fct_opportunities
where is_open
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]

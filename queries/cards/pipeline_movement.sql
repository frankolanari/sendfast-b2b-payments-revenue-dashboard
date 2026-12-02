-- name: Pipeline movement
-- collection: Pipeline
-- display: bar
-- params: [quarter_start, segment, lead_source, owner_id]
-- required: [quarter_start]
-- description: One quarter: how the pipeline due in it got from its start to its end (or to Oct 31, 2026).
select
    c.category,
    c.position,
    c.direction * coalesce(sum(m.amount_usd), 0) as amount_usd,
    count(m.opportunity_id) as deals
from (
    values
    ('start', 1, 1), ('created', 2, 1), ('moved_in', 3, 1), ('increased', 4, 1),
    ('decreased', 5, -1), ('moved_out', 6, -1), ('lost', 7, -1), ('won', 8, -1), ('end', 9, 1)
) as c (category, position, direction)
left join (
    select *
    from analytics.fct_pipeline_movement
    where quarter_start = {{quarter_start}}
  [[ and segment = any(string_to_array({{segment}}, ',')) ]]
  [[ and lead_source = any(string_to_array({{lead_source}}, ',')) ]]
  [[ and owner_id = any(string_to_array({{owner_id}}, ',')) ]]
) as m on c.category = m.category
group by c.category, c.position, c.direction
order by c.position

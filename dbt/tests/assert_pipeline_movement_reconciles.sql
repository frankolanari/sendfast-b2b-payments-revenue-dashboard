-- Every deal's quarter reconciles to the cent, so every filtered total does too:
-- start + created + moved_in + increased - decreased - moved_out - lost - won = end.
select
    quarter_start,
    opportunity_id,
    sum(
        case
            when category in ('start', 'created', 'moved_in', 'increased') then amount_usd
            else -amount_usd
        end
    ) as difference_usd
from {{ ref('fct_pipeline_movement') }}
group by quarter_start, opportunity_id
having abs(sum(
    case
        when category in ('start', 'created', 'moved_in', 'increased') then amount_usd
        else -amount_usd
    end
)) >= 0.005

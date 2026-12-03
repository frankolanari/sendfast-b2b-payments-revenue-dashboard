-- The shared calculations (macros/metric_functions.sql) on their edge cases. Any row fails.

with cases (name, got, expected) as (

    values
    ('attainment', analytics.attainment(50, 200), 0.25),
    ('attainment: no target', analytics.attainment(50, null), null),
    ('attainment: zero target', analytics.attainment(50, 0), null),
    ('left to win', analytics.left_to_win(100, 30), 70),
    ('left to win: target passed', analytics.left_to_win(100, 130), 0),
    ('left to win: no target', analytics.left_to_win(null, 30), null),
    ('coverage', analytics.coverage(140, 100, 30), 2),
    ('coverage: nothing left', analytics.coverage(140, 100, 100), null),
    ('coverage: no target', analytics.coverage(140, null, 30), null),
    ('coverage: nothing open', analytics.coverage(0, 100, 30), 0),
    ('velocity', cast(analytics.sales_velocity(10, 1000, 0.5, 50) as numeric), 100),
    ('velocity: zero cycle', cast(analytics.sales_velocity(10, 1000, 0.5, 0) as numeric), null),
    ('failure rate', analytics.failure_rate(1, 4), 0.25),
    ('failure rate: no transactions', analytics.failure_rate(0, 0), null),
    ('dispute rate', analytics.dispute_rate(1, 8), 0.125),
    ('dispute rate: none succeeded', analytics.dispute_rate(1, 0), null),
    (
        'basis window: 30 days',
        analytics.basis_first_day('30', date '2026-10-31') - date '2026-10-01',
        1
    ),
    (
        'basis window: capped at 1095 days',
        date '2026-10-31' - analytics.basis_first_day('9999', date '2026-10-31'),
        1094
    ),
    (
        'basis window: not a number reads as 1 day',
        date '2026-10-31' - analytics.basis_first_day('abc', date '2026-10-31'),
        0
    ),
    (
        'basis window: no basis',
        date '2026-10-31' - analytics.basis_first_day(null, date '2026-10-31'),
        null
    )

)

select
    name,
    got,
    expected
from cases
where got is distinct from expected

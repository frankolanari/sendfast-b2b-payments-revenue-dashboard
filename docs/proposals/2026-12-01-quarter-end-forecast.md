# Quarter-end forecast (owner, 2026-12-01)

The owner asked for a forecast built for accuracy ("implement the fairer forecast"), with its
formula on screen so anyone can see how each figure is reached.

## Why the weighted forecast runs high

Its chance of winning is the share of deals that were **ever** won after reaching a stage. It is
used to forecast **one quarter**. Deals that are won later, in another quarter, still count in
full. Between Q1 2025 and Q3 2026, the weighted forecast made at a quarter's start was above the
actual every time.

## The method

A quarter's forecast, made a given number of days into it (the **point**: today is 31 days into
Q4 2026, and a quarter's start is 0 days in):

```
Quarter-end forecast = won so far
                     + Σ over open deals due by quarter end (deal value × chance of winning by quarter end)
                     + expected new business
```

- **Won so far:** deals already won at the point with a close date in the quarter, at their won
  value.
- **Open deals due by quarter end:** open at the point, close date on or after the day before the
  point and inside the quarter (the same rule as "on time" today).
- **Chance of winning by quarter end** (per stage):

  ```
  deals won with a close date in their quarter
  ÷ deals open in that stage, and due, the same number of days into each of the 4 quarters before
  ```

  It is measured on every deal, like the weighted forecast's chance. Fewer than 4 quarters are
  used when fewer exist; the first quarter has none and gets no forecast.

- **Expected new business:**

  ```
  wins in the 4 quarters before that were not in their forecast at the same point ÷ number of quarters
  ```

  These are deals won with a close date in the quarter that were neither won already nor open and
  due at the point (new deals, deals pulled in from a later quarter, past-due deals revived).

Values are bookings by close date, not revenue.

## Choosing by track record

The forecast accuracy card shows both methods for every completed quarter, made at the quarter's
start, with the same formula: accuracy = 1 − |forecast − actual| ÷ actual, kept below 0% and
marked "ran high" or "ran low". No quarter's forecast uses its own outcome: rates and new business
come only from the quarters before it.

## Where it lives

- `int_quarter_points`: each quarter's two points (its start, and today's number of days in).
- `fct_quarter_forecast_deals`: per quarter, point and deal: won so far, open and due, or won
  outside the forecast.
- `fct_quarter_stage_rates`: per quarter, point and stage: the chance of winning by quarter end
  and the deals behind it.
- `fct_quarter_forecast`: the forecast's rows, each with the amount it adds; new business rows
  are the earlier quarters' outside wins at 1/n of their value.
- Dictionary metric `quarter_end_forecast_usd` (answer key value from the generator, rule 1a
  approval logged 2026-12-01). Supporting metric `quarter_end_forecast_at_start_usd` for the
  track record.
- Cards: `quarter_forecast` (the working), `quarter_forecast_deals` and `quarter_rate_deals`
  (the lists behind it), and new columns on `forecast_track_record`.

## Not in this change

Scenarios (worst, likely, best) and concentration on the top 3 deals (plan item 4). Rep-judgment
categories and buyer evidence are not in the CRM data.

# Stage 7B screens: proposal

Status, 2026-11-27: **approved; being built.** Choices 3 to 6, targets carrying into later
quarters, PGlite for the demo and the check updates (no current check removed) are approved. The
owner's notes under "Filters" replace choices 1 and 2 and the "Controls" lines. Figures are from
the current full-scale synthetic data, as of Oct 31, 2026.

Every chart keeps the same order: short name, finding, small note.

## Filters (owner's note, 2026-11-27; not yet designed in detail)

This replaces choice 1 below and the "Controls" lines under each page.

**One period control.** It defaults to dates and can be switched to week, month, quarter or year,
then a value picked (for example Q1, Q2, Q3). The choice sets the start and end of the current
period. The labels needn't say "from" and "to".

**Weeks** (owner, 2026-11-27, decided). The reader picks the **date week 1 starts**; every week is
seven days, always, even across a month end. Starting Oct 1: Oct 1–7, 8–14, 15–21, 22–28, then
Oct 29 – Nov 4. A week running past the data's last day is marked "part week". The default start is
the 1st of the month. Assumed: later weeks keep counting from the chosen date (the next is
Nov 5–11) until another start date is picked. Revenue and retention are monthly figures and cannot
be shown by week.

**Win rate, sales cycle and deal size** (owner, 2026-11-27, replaces choice 2). A switch in the
filter sets what they are based on: the selected period, or the last N days ending on the period's
last day. N defaults to 90 and can be changed. Assumed: the arrow compares with the stretch of the
same length just before, and each figure shows how many deals it rests on.

```
Based on   [ Selected period | Last (90) days ]        Aug 3 – Oct 31, against May 5 – Aug 2
```

**Owner's answers, 2026-11-27.** Choice 3 (median deal size): approved. Targets (choice 7): a
target from the CRM is the default; a change is saved and stays until someone changes it again; in
production only people with permission may change it, while others may try values without saving.
Open: choices 4, 5 and 6, whether a set target carries into later quarters, and the check changes.

**Static demo database** (owner, 2026-11-27, approved): PGlite, Postgres running in the browser, holding only the target tables and running
the same view SQL as the marts, with edits kept in that browser. No server, and no calculation
rewritten outside the database.

**Target cards** (owner, 2026-11-27 and 29, decided): name and what it measures, the figure over a
notched bar with the target marked on it and its amount written underneath, and a fixed-form footer.
Short of the target the marker sits at the end of the bar; past it the marker moves inside and the
excess is drawn in green. Coverage marks what is left to win. No written findings on these cards.
Open: whether the same applies to every other card and chart.

**Won card** (owner, 2026-11-29): the share of target is written under the point where the bar stops,
and the footer says only what is left to go (or how far over). Forecast and coverage get different
charts, still to be chosen.

**Overview enhancement** (owner brief, 2026-11-29, built; replaces the Overview wireframe): four
sections (executive overview; cumulative bookings against target, with the monthly view kept as a
switch; forecast composition; pipeline health), then the deal lists. Forecast shows two columns,
coverage the ratio, with its bar under pipeline health. **Missing data:** Commit and Best Case need
a CRM forecast category, which no source field provides; open deals are split by sales stage.

**Two levels.**

- A general filter applies to every chart on the page.
- Each chart also has its own filter: a different period and the other filters relevant to it.
- A chart with its own filter stops following the general one.
- Clearing it returns the chart to the general filter at once.

**Speed.** Switching back must feel instant. Results already fetched are kept in the browser
(the app already caches them for the visit), so returning to the general filter needs no new query.

**To settle before building**

- What a target means for a week, a month or a year, since targets are quarterly.
- Which periods the static demo holds: it can only show combinations prepared in advance.
- Which filters each chart offers. Some figures are "as of today" and take no period.

## Overview (new, opens by default)

Controls: quarter (default Q4 2026), segment, lead source, rep.

```
┌ Won against target ──────┬ Forecast against target ─┬ Pipeline coverage ───────┐
│ $373K of $2.8M           │ $4.0M of $2.8M           │ 2.8×                     │
│ 13% of target, month 1   │ 141% of target           │ of what is left to win   │
└──────────────────────────┴──────────────────────────┴──────────────────────────┘
┌ Win rate ────────────────┬ Sales cycle ─────────────┬ Deal size ───────────────┐
│ 34%  ▼ 3 points          │ 64 days  ▼ 18 days       │ $23K median  ▼ $4K       │
│ Aug–Oct against May–Jul  │ won deals                │ won deals                │
└──────────────────────────┴──────────────────────────┴──────────────────────────┘
┌ Forecast by month ─────────────────────────────────────────────────────────────┐
│ Past forecasts ran high: actual came in 11% to 66% below, in all 7 quarters    │
│ bars: won + weighted   line: target (quarter ÷ 3)   dots: won a year earlier   │
└────────────────────────────────────────────────────────────────────────────────┘
┌ Top deals closing ───────────────────────┬ Needs attention ────────────────────┐
│ Volta Markets   $445K  proposal   Dec 6  │ 13 deals past close date    $903K → │
│ Ivory Freight   $433K  negotiation Nov 8 │ 21 deals moved twice+       $1.5M → │
│ Tidal Labs      $412K  proposal   Nov 18 │ 6 of 11 reps forecast below target →│
│ (five rows)                              │                                     │
└──────────────────────────────────────────┴─────────────────────────────────────┘
```

Segment and lead source filter the sales figures. Targets exist per rep only, so under those
filters the target figures show "targets are set per rep" instead of a percentage.

## Team (new)

Controls: quarter, rep.

```
┌ Rep scorecard ─────────────────────────────────────────────────────────────────┐
│ finding: 6 of 11 reps forecast below target this quarter                       │
│ Rep │ Target │ Won │ Attained │ Last 4 qtrs │ Forecast │ Created │ Win rate │  │
│     │ Cycle │ Velocity │ Overdue │ Data quality          (grouped by team)     │
└────────────────────────────────────────────────────────────────────────────────┘
┌ Open pipeline by rep (moved from Pipeline) ┬ Sales velocity (moved) ───────────┐
└────────────────────────────────────────────┴───────────────────────────────────┘
┌ Targets ───────────────────────────────────────────────────────────────────────┐
│ Mid-market baseline: ( ) growth [10] %   ( ) amount [ ]      $190K per rep     │
│ Rep            Baseline   Adjustment    Target                                 │
│ Efe Adeyemi    $190K      [+55,000]     $245K     reset to baseline            │
│ Femi Bello     $190K      [+65,000]     $255K     reset to baseline            │
│                                  [Save]   [Restore generated targets]          │
└────────────────────────────────────────────────────────────────────────────────┘
```

You type the growth rate or amount, and each rep's adjustment. The database calculates the targets.

## Changes to the other pages

| Page                | Change                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pipeline            | Remove the win rate and sales cycle tiles (now on Overview), open pipeline by rep and sales velocity (now on Team). Add pipeline movement (waterfall for one quarter), slippage by quarter, and open pipeline by stage and close month. Merge "Win rate by lead source" and "Deal outcomes" into **Source performance**: by lead source only, with won, open, lost and win rate |
| Revenue & retention | Add to Monthly net revenue: "October's minimum-commit true-up is billed in November, so the latest month reads low"                                                                                                                                                                                                                                                             |
| Account health      | At-risk accounts and concentration first; failures, disputes and returns below                                                                                                                                                                                                                                                                                                  |
| Account 360         | No change                                                                                                                                                                                                                                                                                                                                                                       |

## Choices I need from you

|     | Choice                                              | My recommendation                                                                        |
| --- | --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | Period on Overview and Team                         | A quarter picker, because targets are quarterly. Other pages keep their current periods  |
| 2   | "Previous period" for win rate, cycle and deal size | Last three months against the three before. One month of a quarter is too few deals      |
| 3   | Deal size                                           | Median won deal. A few very large deals pull the average to about three times the median |
| 4   | Needs attention                                     | The three lines shown above, each linking to the list behind it                          |
| 5   | Data quality (per rep)                              | Share of open deals with no amount, no lead source or a past close date                  |
| 6   | Forecast                                            | Keep the approved definition, and show how far past forecasts were from actual           |
| 7   | Static demo                                         | Targets editable in your browser, marked "saved in this browser only", with a reset      |

## Checks this layout changes (needs your approval)

The browser and accessibility checks list pages and charts by name, so moving charts changes them.

- Browser check: add Overview and Team; move "Open pipeline by rep" and "Sales velocity" to Team;
  replace "Win rate by lead source" and "Deal outcomes" with "Source performance"; add the three
  new Pipeline charts.
- The "group by and focus" check uses the Deal outcomes chart. Source performance has no group-by,
  so I would point that check at Sales velocity on Team, which keeps group-by. The focus-on-a-card
  part would be removed. **This one removes coverage**, so say if you would rather keep the
  outcomes chart's group-by on Source performance.
- Accessibility check: add Overview and Team.

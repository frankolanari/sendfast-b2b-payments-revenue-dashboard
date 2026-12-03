# Field guide: building a dashboard with an AI agent

What we learned building the SendFast revenue dashboard, from 2026-11-23 to 2026-12-03, boiled down from the build journal (117 entries). It is written for you, the owner, so the next project starts from what we know. The agent's version is the `dashboard-in-a-day` skill in `skill/`; this guide explains the reasons behind it and the working habits that helped.

## 1. What we made

- A fictional company, SendFast, with 24 months of invented history, six planted stories, and data that looks real.
- A pipeline from raw tables to 27 marts (the finished tables the dashboard reads), then 74 card queries, a small read-only server and six pages: Pipeline & funnel, Forecast, Revenue & retention, Team, Account & deal risk, Account 360.
- A safety net: 29 metrics checked against an independently computed answer, 206,224 on-screen figures recalculated without SQL, 44,116 more compared with a second route, 276 data tests, 39 browser tests, accessibility 100 on every page, and every query under 0.05 seconds at the end.
- A live demo (https://sendfast-dashboard.pages.dev) and a record of every decision.

## 2. Ten principles

1. **Invent the truth first, then check everything against it.** The made-up world, with a known answer for every metric, is what lets anyone say a number is right. Without it, "looks plausible" is the only test.
2. **Write the definition before the SQL.** The answer is computed in plain code from the world; the SQL has to match it. When two independent routes agree, you can believe the number. When they disagree, you learn something (a customer the business could not match changed two metrics).
3. **One definition, one place.** Each metric rule lives once, in a mart. Every time a rule was written a second time in a query, a number later disagreed.
4. **Never loosen a check to pass it.** Fix the code. Changing a test, a tolerance or the answer key needs your approval and a logged reason. This is what makes a green light mean something. Twice a gate passed without checking anything (untracked files were never looked at); the first was caught only because someone read the output, not just the exit code.
5. **Test everything the screen can show, and print what is not tested.** The accuracy test recalculates every figure across many periods and filters. It also lists what it could not check, every run, so a gap is visible and not assumed fine.
6. **Look with your eyes.** Green tests found nothing when a card showed a number nobody should trust, when charts looked fake, and when a long message made a card wider than a phone. View every page on a phone and on the small dataset, and open every screenshot.
7. **Figures beat sentences.** Written findings only fit the cases their author thought of. Labelled figures in fixed forms hold up under any filter. Where a figure is calculated, show the working: base times rate equals result, with the deals that add up.
8. **Every number opens its records.** A count that does not lead to the names behind it is only half useful. The same list window serves every drill-down, headed by the sum it explains.
9. **One meaning per click, and fewer controls.** We changed what clicking a chart did three times before settling: only the expand button zooms, and nothing else filters the page. Controls that appear when asked keep a demo readable.
10. **Remove whole features, and record reversals.** Target editing took a role, a table, a server route and 28 tests to keep safe, then you decided it was not needed. Removing the button would have left all of that. The journal keeps the reversal, so nobody walks the same road twice.

## 3. How the build went

| Dates          | What happened                                                                                                                        | What it proved                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 11-23          | Plan, critical review of the plan, scaffold, schema contract, the CRM map layer                                                      | The plan had weaknesses worth finding in an afternoon; the contract gave everything a shared shape                      |
| 11-24          | Generator with planted stories and answer key; dbt marts; metric dictionary and golden numbers; a Metabase layer                     | Nine metrics matched the key before any check existed; two metrics the warehouse could not know were found              |
| 11-25 to 11-27 | React front end, chart library, interactivity, static demo; Metabase removed; gate 7 passed                                          | Dropping the BI tool made reads faster (0.004 to 0.031 s against 0.20 to 0.28 s) and left nothing hand-made             |
| 11-27 to 12-03 | Stage 7B: sales targets, deal history, five-page layout, forecast, funnel, cohorts, team, filters, sorting, loading, dark mode, logo | The accuracy test, then the independent recalculation, found real errors; the design settled through your review rounds |
| 12-03          | Gate 7B merged and tagged, demo published                                                                                            | A public link, built from checked numbers                                                                               |

Gates passed in order (tags `gate-0` to `gate-7b`). Some needed several loops: stage 0 needed four local runs and one in CI; stage 3 six; stage 7 three plus a Metabase removal.

## 4. Decisions that shaped it, and the ones reversed

| Decision                                           | When           | Why                                                                            | Later                                                                     |
| -------------------------------------------------- | -------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Our own React app, not Metabase's SDK or paid tier | 11-23          | Embedding paths either dead-ended in production or cost money                  | Metabase removed entirely on 11-27: slower reads and extra moving parts   |
| One map file per messy source (the "hub")          | 11-23          | Swapping a CRM becomes one readable file                                       | Not yet exercised with a second CRM                                       |
| UTC everywhere                                     | 11-24          | A transaction at 23:30 in Lagos lands on a different day depending on who asks | Held                                                                      |
| Pricing keyed by the billing customer              | 11-24          | Revenue must not depend on a tidy CRM                                          | Held                                                                      |
| Name, finding, note on every card                  | 11-25          | Easy scanning                                                                  | Reversed 11-27: written findings do not scale; figures lead               |
| A filter on every card                             | 11-27          | Control                                                                        | Reversed 11-30: overwhelming; filters live in the expanded window         |
| Click to filter, then click to open                | 11-25, 11-30   | Shortcuts                                                                      | Reversed 12-01: one meaning per click                                     |
| A forecast of stage-weighted open deals            | 11-27          | Standard method                                                                | Beside it 12-01: a quarter-end forecast, 68% average accuracy against 22% |
| Editable sales targets                             | 11-27          | Managers adjust targets                                                        | Removed 12-02: needless complexity for a demo                             |
| Light and dark                                     | 11-25          | Choice                                                                         | Dark only 12-02                                                           |
| A "Synthetic data" tag in the header               | From the start | Honesty                                                                        | Removed 12-02; a quiet footer line and README say it instead              |
| A green gate is an approved gate                   | 11-23          | Gates are strict enough to replace a click                                     | Held; human sign-offs (design, realism) stay real stops                   |

## 5. Working with the agent

**What helped**

- Asking for a critical review of the plan before building, instead of validation.
- A short plan and then "go". "Don't do anything yet, just tell me what is next" when you wanted a pause.
- A reference screenshot: it settled in one step what descriptions had not.
- Saying that a request reverses an earlier decision. The journal then records it, and the agent does not defend the old one.
- Short yes-or-no lists to close a design discussion.
- Page names: "Team" and "Pipeline & funnel" remove all doubt about what "this table" means.

**What cost time**

- Design rules that arrived after the pages existed (sorting, "All" as its own place, skeleton loading, one meaning per click). Each touched every page. The skill now applies them from the first page, so these rounds should shrink.
- Changing the same behaviour more than once (clicks, filters). Decide the interaction model once, early.
- Requests for things the data does not have (forecast categories). The agent checks the source columns first now.

**What the agent will not do, by design**

- Weaken a check, edit the answer key or a tolerance without your approval.
- Handle a token or secret. Chart-library installs that need your account, the Cloudflare token and GitHub secrets are yours: it writes the exact command.
- Publish publicly or reverse your decisions without asking.

**What the agent should do for you every time**

- Say what failed, not only what passed, and name what it did not verify.
- Show evidence you can look at, having looked at it first.
- Keep the journal, including dead ends.

## 6. Where the time went

Stages 0 to 7 (empty folder to a working front end with correct numbers) ran 11-23 to 11-27. The next seven days were Stage 7B: your review rounds and what each uncovered. Three kinds of work:

1. **Design decisions that can now be made in advance:** filters, clicks, sorting, totals, loading, theme, identity, the working behind a figure. These are in `references/dashboard-design.md`.
2. **Real discoveries about data:** a forecast that ran high every quarter, censoring at the edge of the data window, a name used for two different sums. These will recur in any domain, and the accuracy test finds them if it runs from the first card.
3. **Infrastructure surprises:** CI's small data exposing a layout bug, Postgres compiling short queries for a second, push and deploy tooling quirks. All recorded in `references/pitfalls.md`.

A day is plausible when the brief is settled up front, the reference repo is forked, and the decided design is applied from the first page. It has not been measured yet; the logistics project will be the first real figure, so record times.

## 7. Checklists

**Before you start (you)**

- The brief approved, including the first page and the stories.
- Logo (SVG or transparent PNG) and name.
- Reference screenshots of anything you picture.
- Accounts: GitHub, Cloudflare. Decide who creates the deploy token (you).

**Before the agent shows you anything**

- The accuracy test passes and its "not checked" list is read.
- Every screenshot opened; every page seen at phone width and on the small dataset; accessibility passes.

**Before publishing**

- A line saying the data is synthetic.
- CI green; live site visited page by page.
- No secrets in the repo; the deploy token stored by you.

**When a number looks wrong**

- Ask the agent to reproduce it in the generator first, then fix, then journal it.

## 8. Logistics: what carries over, what is new

**Carries over unchanged:** the whole data pipeline pattern, the accuracy test, gates, CI, the chart kit, cards, filters, sorting, loading, dark theme, the demo and deploy.

**New, and worth deciding in the brief:**

- **A geography table** (hubs, cities, lanes with coordinates) as part of the contract.
- **The map.** The chart kit ships a choropleth (with zoom, markers and tooltips), a bubble map, a route map and a globe, none used here and so untested. Do a spike first: render sample data at three zoom levels with our colours. Then decide what a click does (the standard list window), how it reads on a phone, and how big the geometry is in the static demo. Pair the map with the same data as a table.
- **Events, not deals.** Shipments produce scan events, so time-based measures (on-time delivery, dwell time) need clear rules for shipments still in transit, which is the same censoring problem as recent cohorts.
- **Rate cards with effective dates**, as with prices here.

A draft logistics brief to react to is in `skill/dashboard-in-a-day/examples/logistics-brief-draft.md`.

## 9. Words used here

- **Answer key:** expected values for every metric, computed from the invented world in plain code.
- **Golden check:** compares the answer key with the marts and the server's answers.
- **Gate:** a command that must pass before the next stage starts. Gates are cumulative.
- **Mart:** a finished table the dashboard reads; all metric rules live there.
- **Card:** one committed SQL query behind one tile, chart or list.
- **Snapshot:** every card's answers saved as files, so the demo needs no database.
- **Hub:** the pattern of one map file per messy source, so the core never changes.
- **Censoring:** a measure that is incomplete because the data window starts or ends mid-way.
- **Skeleton:** the grey placeholder shapes that show while something loads.

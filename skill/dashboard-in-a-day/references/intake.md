# Intake: from an objective to a brief

Ask these with the owner, in this order, a few at a time. Where the owner is unsure, propose something concrete and let them correct it (a proposal to react to beats an open question). Record every answer in `docs/brief.md` (`templates/brief.md`). Nothing is built until the owner approves the brief.

## 1. The business, in a paragraph

- What does it sell, to whom, and how does value or money flow? Name the loop in order: acquire, convert, deliver, keep or grow. (SendFast: lead, deal, onboarding, payments, revenue, churn.)
- Give the fictional business a name and an identity. The owner gave SendFast a name so the page reads as a business, not an exercise. Ask for the logo (SVG, or a PNG with a transparent background) and whether it is dark only.

## 2. The sources

- Which systems of record exist? Mark each: **messy and swappable** (gets one readable map file; this is the "hub", the CRM in SendFast) or **stable and already clean** (an upstream pipeline you do not build; Stripe's tables in SendFast).
- For each, which fields are IDs, which are timestamps (all UTC, or converted at the door), which are categorical values that differ between vendors.
- How do the sources join? Which key is trusted (SendFast priced revenue off the billing customer, because revenue must not depend on a tidy CRM)? What share will not match, and what does the business then genuinely know?

## 3. The entities and grain

List the canonical tables (the schema contract): name, one row is, key, columns, allowed values. Aim for 10 to 20. Anything that changes over time (prices, targets, ownership, stage) needs effective dates or a history table; ask what history the pages need (deal change history was added late in SendFast and cost a rework).

## 4. The pages

5 or 6 pages, each answering a question. The first page is the story the owner leads with. One page is a **drill target** that every list links to (Account 360). For each: its question, its 4 to 8 cards, and what a reader clicks to see more. Ask for a **reference screenshot** of any page or chart the owner has in mind: one screenshot settled what pages of description had not.

## 5. The metrics

20 to 40. For each: name, a one-line definition, grain, unit, and what it excludes. For each, ask: can the business actually know this from the sources? (An answer key computed from ground truth can expect knowledge no warehouse has.) Check every category the owner names against the source columns before promising it (SendFast's forecast categories did not exist in the CRM).

- Which metrics are windowed or first-event based (censored at the data window's start)? Which are "months since X" (censored near the as-of date)?
- Which need a sample-size floor (win rate on 3 deals means nothing)?

## 6. Planted stories

4 to 6 findings the data must contain, so the dashboard has something true to show: what happens, to whom, when, how it looks in the raw tables, and a detection rule fixed before results. Each must survive a different random seed. Examples from SendFast: a rep who slips, a corridor that fails, a cohort that churns.

## 7. Time, scale and place

- Fixed as-of date and history length (SendFast: 2026-10-31, 24 months), UTC everywhere, fiscal calendar if any.
- Two scales: full (the demo) and small (CI). The small one hides bugs and shows others; both are tested.
- Local first; the public demo is a static snapshot on a free host.

## 8. Taste, in a sentence each

Dark only or both; the chart library the owner likes; density; whether pages are for scanning or for working. These are cheap now and expensive later.

## 9. Out of scope

Write down what is parked (login, live data, editing, exports) so it is not rebuilt by accident. SendFast added target editing and removed it a week later.

## Done when

The brief has: business paragraph, sources with keys, entity list, pages with questions, metric list with definitions, planted stories with detection rules, as-of date and scales, and the owner's "yes".

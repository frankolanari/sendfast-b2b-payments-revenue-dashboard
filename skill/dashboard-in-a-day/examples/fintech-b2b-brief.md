# Example: the SendFast brief, as it ended up

This is the brief behind the reference repo, reconstructed from its plan, contract, generator config and journal. Use it to judge the level of detail a brief needs, not as content to copy. Status: APPROVED (2026-11-23), amended through 2026-12-03.

## The business

SendFast is a fictional B2B cross-border payments API. Companies pay money across corridors (such as USD-NGN, GBP-KES) over local rails. Loop in order: lead, deal (discovery, qualified, proposal, negotiation, won), onboarding (activation is the first payment after the win), usage, revenue, retention or churn. Revenue has a platform fee, a usage fee in basis points of volume, an FX margin and true-ups. Identity: the SendFast wordmark (light text, three orange chevrons), dark only.

## Sources

| Source | Kind | Notes |
|---|---|---|
| CRM (HubSpot-shaped) | Messy, swappable: one YAML map, `mappings/crm/hubspot.yml` | Accounts, contacts, leads, opportunities, stage history, property history, sales targets; its values differ from the canonical ones |
| Billing (Stripe-shaped) | Stable | Minor units and Unix timestamps in raw; customers, subscriptions, invoices, lines |
| Ledger | Stable | Merchants, transactions, disputes |
| Rates | Reference tables with effective dates | Pricing rates and FX rates |

Join: billing customer to CRM account by explicit id, then by unique domain. About 98% match, deliberately; the rest is real-world mess. Pricing is keyed by the billing customer so revenue does not depend on a tidy CRM.

## Entities

Seventeen canonical tables (the first plan had fifteen; deal property history and sales targets were added in the redesign). Contract version 2.1.0, with a changelog.

## Pages (final)

Pipeline & funnel (first: the story the owner leads with), Forecast, Revenue & retention, Team, Account & deal risk, Account 360 (the drill target). Reference: the owner supplied a sales dashboard, audited for the questions it answers and the repeats it has.

## Metrics

Twenty-nine in the dictionary at the end (nineteen at first). Examples: total payment volume, net revenue, take rate, platform MRR, net and gross revenue retention, logo churn (contract and silent), activation days, failure rate, dispute and return rate, win rate, sales cycle, pipeline created, won, weighted pipeline, forecast, stage probability, target attainment, pipeline coverage, slippage, forecast accuracy, pipeline movement, revenue at risk, top-10 concentration, sales velocity, quarter-end forecast. Knowability: unmatched billing customers have no won date, so activation and first-year revenue by source exclude them. Sample floor: a win rate on fewer than 10 closed deals is dimmed, not ranked.

## Planted stories

| Story | What | Detection |
|---|---|---|
| Corridor spike | USD-NGN on the NIP rail fails 22% in March 2026 | Raw failure rate by corridor, rail and month |
| Partner leads | Lower win rate (x0.55) but bigger companies that transact 3x and churn at half the rate | Cohort by lead source |
| Pricing-change cohort | The 2025Q1 cohort gets a price rise on 2025-09-01 and churns faster | Cohort retention before and after |
| Slipping rep | One rep slips 85% of due deals and keeps stale close dates | Slippage by rep |
| Concentration | One enterprise customer carries about 30% of volume | Top-10 concentration |
| Slow activation | Accounts slower than 45 days to first payment churn 4x | Churn by activation speed |

## Time, scale, place

As-of 2026-10-31, 24 months of history, UTC. Full scale for the demo; 0.1 scale in CI. Local first; the demo is a static snapshot on Cloudflare Pages.

## Out of scope (parked, then some removed)

Login; a live cloud database; target editing (built, then removed); the Salesforce swap rehearsal and conformance suite (planned, not built); forecast scenarios.

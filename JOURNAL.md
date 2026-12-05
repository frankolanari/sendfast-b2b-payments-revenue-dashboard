# Build Journal: Synthetic-First Dashboard Project

A running record of decisions, pushback, problems and lessons, written so it can become a technical article, LinkedIn and X posts, a case study, a book chapter, or a video.

Rules: add entries, never rewrite old ones. Honest beats polished. Template and rules are in `PLAN.md`, Section 14.

---

## 2026-11-23 · Planning · The idea: let AI build dashboards without ever touching real data
**Type:** milestone
**What happened:** Set the core idea for the project. AI builds the whole dashboard stack against a schema contract and synthetic data only. A human swaps in real credentials at the end, after automated conformance checks that return only aggregate pass/fail results.
**Why it matters:** Teams want the speed of AI-built dashboards but can't let an AI near customer or payment data. This separates the two: the AI gets speed, the human keeps control of the data.
**Options considered / pushback:** Building directly on real data with AI (fast, but a privacy problem). Building by hand (safe, slow).
**Quotable line:** "The fastest way to build a dashboard with AI is to make sure the AI never sees your data."
**Tags:** #linkedin #article #case-study #book #skill

## 2026-11-23 · Planning · Asked for a critical review instead of validation
**Type:** pushback
**What happened:** Before building, asked for a critical audit of the plan: "don't just validate it." The review found three main weaknesses: the front-end route depended on a paid feature, the "swap to production" was claimed but never demonstrated, and Metabase content wasn't version-controlled on the free edition.
**Why it matters:** The weaknesses were found in an afternoon of review instead of day three of a build.
**Quotable line:** "I asked the AI to tear my plan apart before I let it build anything."
**Tags:** #linkedin #x #book #skill

## 2026-11-23 · Planning · Dropped the Metabase React SDK as the main route
**Type:** decision
**What happened:** Checked Metabase's current docs. The React SDK is Pro/Enterprise only, API-key authentication is for local evaluation only, and theming in code plus drill-through in embeds are paid features. Switched the main route to a custom React app calling the Metabase REST API through a small proxy.
**Why it matters:** The whole method is about swapping to production. A front end that can't go to production on the free edition breaks that promise. The REST route also gives full design control.
**Options considered / pushback:** SDK in evaluation mode (fine for a demo, dead end for production). Guest embeds (free, but no drill-through and only light/dark themes). Paying for Pro (breaks reproducibility for anyone cloning the repo).
**Quotable line:** "Check what's free in production before you build the demo, not after."
**Tags:** #article #case-study #skill

## 2026-11-23 · Planning · Pushback: Stripe data is already in Postgres
**Type:** pushback
**What happened:** The review suggested modelling raw data as connector-shaped sources. Pushed back on the billing side: any team with a competent data engineer already has a Stripe → Postgres pipeline, so this project starts from those landed tables. The CRM is the genuinely messy part.
**Why it matters:** Kept scope tight. Effort goes where real-world mess actually lives.
**Quotable line:** "Don't rebuild the pipeline your data engineer already owns."
**Tags:** #linkedin #case-study #book

## 2026-11-23 · Planning · The hub principle: one readable map file per CRM
**Type:** decision
**What happened:** The dashboard plugs into one canonical, normalized CRM shape. Each real CRM gets a YAML map file that a person can read and edit: column renames, value mappings (deal stages, lead sources), and flags for things a CRM can't provide (such as stage history). A script compiles the map into staging SQL. Swapping HubSpot for Salesforce means writing a new map file; nothing downstream changes.
**Why it matters:** This is the "hub" or "modular" way of building: the core never changes, only the adapters do. Value mapping (not column renaming) is where CRMs really differ.
**Quotable line:** "Renaming columns is easy. Mapping what 'closed won' means in each CRM is the real work."
**Tags:** #article #case-study #book #skill

## 2026-11-23 · Planning · Rates are first-class tables
**Type:** decision
**What happened:** FX rates and per-customer pricing (basis points, FX margin, platform fee, minimum commit) are their own tables with effective dates.
**Why it matters:** Without effective dates, a renegotiated price silently rewrites last year's revenue. Fintech readers will look for this.
**Quotable line:** "If your pricing table has no effective date, your historical revenue is a guess."
**Tags:** #linkedin #x #article

## 2026-11-23 · Planning · Stage gates with a loop-until-green rule
**Type:** decision
**What happened:** Every stage ends in a gate: automated checks plus, where needed, an owner sign-off. Gates are cumulative. If a gate fails, the agent finds the root cause, fixes the code and reruns the whole gate. Same failure 3 times → stop and ask. Weakening a test to pass needs owner approval.
**Why it matters:** AI builds fast; gates make sure fast doesn't mean broken. "Fix the code, not the check" keeps the AI honest.
**Quotable line:** "An AI that can edit its own tests will eventually pass them. Gates stop that."
**Tags:** #linkedin #x #article #skill

## 2026-11-23 · Planning · Local first, cloud later
**Type:** decision
**What happened:** Build everything locally for speed, but follow cloud-ready rules from the first commit. Later target: Supabase Cloud (data), Metabase on a VPS via Coolify, Cloudflare Pages (front end) and a Cloudflare Worker (proxy). The public cloud version still runs synthetic data; it's the demo, not the production swap.
**Why it matters:** Moving to cloud should be configuration, not a rewrite.
**Tags:** #case-study #skill

## 2026-11-23 · Planning · Chart library left open on purpose
**Type:** decision
**What happened:** Have two preferred chart libraries in mind; ECharts is the fallback. Decision deferred to Stage 7, judged on chart types needed, design-token support, React 19, distinct look, and maintenance. Charts sit behind our own components so the library can be swapped.
**Tags:** #skill

## 2026-11-23 · Planning · Turning the method into a skill
**Type:** decision
**What happened:** Goal beyond this project: next time, state an objective (for example, a delivery logistics dashboard) and the same method runs again. Decided to capture reusable lessons with `#skill` tags during the build and extract the skill at the end (Stage 11), proven by a dry run on a logistics domain.
**Quotable line:** "Build it once properly, then turn the process into the product."
**Tags:** #linkedin #book #skill

## 2026-11-23 · Planning · Naming: SendFast B2B Payments Revenue Dashboard
**Type:** decision
**What happened:** Named the project and the fictional company. "Synthetic-first" was the first idea, but it describes how the project is built, not what the dashboard shows. A stranger reading the repo name should know the business and the purpose at a glance. Settled on "SendFast B2B Payments Revenue Dashboard". SendFast is the fictional cross-border payments API company the synthetic data describes.
**Why it matters:** The name is the first thing a hiring manager or reader sees. It should say what the dashboard is for; the method belongs in the README's first line.
**Options considered / pushback:** `synthetic-first-revenue-dashboard` (method-first, no business context), `b2b-payments-revenue-dashboard` (clear but generic), `payments-lead-to-revenue-dashboard`. The owner chose to add a company name to give the fictional business an identity.
**Quotable line:** "Name the project for what it shows, not how you built it."
**Tags:** #linkedin #case-study #skill

## 2026-11-23 · Stage 0 · Owner decisions before the first line of code
**Type:** decision
**What happened:** Before scaffolding, the agent checked the machine and the GitHub repo against the plan and raised three mismatches. The owner decided all three: pin Node 24 LTS instead of 22 (24 is the active LTS line and is what's installed), make the repo public now so branch protection can enforce the gates on a free GitHub account, and do Stage 0 only in this session.
**Why it matters:** The gate system depends on branch protection. On a free account, a private repo can't enforce it, so "merge only on green CI" would have been a promise, not a rule.
**Options considered / pushback:** Keep the repo private and enforce by convention until Stage 9 (rejected: the gates are the point). Install Node 22 to match the plan (rejected: older LTS line, no benefit).
**Quotable line:** "A rule your tools can't enforce is just a suggestion."
**Tags:** #linkedin #skill

## 2026-11-23 · Stage 0 · Version pins checked against vendors, not memory
**Type:** decision
**What happened:** Resolved the Stage 0 [verify] items from live sources. Supabase Cloud runs Postgres 17 (17.11 builds), so the local data and app DBs pin `postgres:17.11-alpine`. Metabase is pinned to `v0.64.8.3`, the newest patch on the `v0.64-lts` line, not the newest release (`v0.65.6.3`): the 0.65 line shipped three patches in three days, which is the wrong thing to pin an API bootstrap against. Web search results disagreed on the latest Metabase version, so the Docker Hub tag list was used as the source of truth.
**Why it matters:** The bootstrap (Stage 6) talks to Metabase's REST API, which changes between versions. Pinning the LTS line means fewer surprise breaks.
**Plan deviations:** (1) The `prod` compose profile is not defined yet; it has nothing to run until the conformance CLI exists, so it moves to Stage 8. (2) Env templates are `.env.example` (local, matches the README's `cp .env.example .env`) and `.env.cloud.example`, instead of `.env.local.example`. (3) `deploy/sql/roles.sql` waits until there are schemas to grant on (Stage 3/4).
**Quotable line:** "Pin the boring version. Your bootstrap script will thank you."
**Tags:** #skill

## 2026-11-23 · Stage 0 · Gate 0 passed locally after three loops (one was a false pass)
**Type:** problem-fix
**What happened:** Gate 0 took four runs. Run 1 failed: port 5432 was already taken by another project's Postgres on the same machine. Run 2 printed "Gate 0 passed", but that was hollow: `pre-commit run --all-files` only checks files git tracks, and nothing new was staged yet, so prettier, eslint and check-yaml all skipped, and gitleaks only scanned the two old commits. Run 3, with everything staged, failed for real: prettier had reformatted `pnpm-lock.yaml`. Run 4 passed with every hook actually checking files.
**Why it matters:** A green check that checked nothing is worse than a red one, because it looks like proof. The only reason it was caught is that the output was read, not just the exit code.
**Problem → fix:**
- Port clash → the data DB's host port defaults to 55432 (env-driven, so anyone can change it). The other project's container was not touched.
- False pass → stage files before running the gate. A first run on a fresh scaffold has to be checked for "Skipped".
- Prettier on lockfiles → `.prettierignore` covers `pnpm-lock.yaml`, `uv.lock`, `PLAN.md` and `JOURNAL.md`.
- Also: the first run's exit code was 0 even though `make` failed, because the output was piped through `tail`. Reruns use `set -o pipefail`.
- Also: pnpm 11 silently wrote a `pnpm-workspace.yaml` exempting `typescript-eslint@8.74.0` (published that day) from its minimum-release-age rule. Rather than keep a supply-chain exemption, pinned 8.73.0 and deleted the file.
**Numbers:** first `make up` 17 min (image pulls on a slow connection); warm Gate 0 rerun 6 s; Metabase healthy about 2 to 3 min after container start on first boot.
**Quotable line:** "My first green check had checked nothing. Read the output, not the exit code."
**Evidence:** branch `stage-0-scaffold`.
**Tags:** #linkedin #x #skill

## 2026-11-23 · Stage 0 · Gate 0 passed in CI and merged
**Type:** gate-pass
**What happened:** CI failed once before going green: `astral-sh/setup-uv@v10` doesn't exist, because that action publishes only exact tags (`v10.4.0`), not a moving major tag. Fixed after checking every other action reference exists. Then `lint` and `secrets` went green, branch protection was switched on for `main` (PR required, both checks required, applies to admins), PR #1 was merged and tagged `gate-0`.
**Numbers:** CI lint 1m39s cold, secrets 7s.
**Evidence:** PR #1, tag `gate-0`.
**Tags:** #skill

## 2026-11-23 · Stage 1 · Owner decision: a green gate is an approved gate
**Type:** decision
**What happened:** After Gate 0, the owner set the working rule: "If it works, all the tests passes. Let's move on." From now on, when a gate's automated checks pass locally and in CI, the agent merges, tags and starts the next stage without waiting. For gates that also have a human sign-off, the agent saves the evidence and links it so the owner can object afterwards. The agent still stops on a blocked gate, on anything that would weaken a check, and on decisions the plan reserves for the owner (such as the chart library at Stage 7).
**Why it matters:** The gates are now trusted enough to replace a human approval click. That is the point of making them strict.
**Quotable line:** "Once the checks are strict enough, 'green' is the approval."
**Tags:** #linkedin #book #skill

## 2026-11-23 · Stage 1 · The schema contract, and a resolved contradiction in the plan
**Type:** milestone
**What happened:** Wrote `contract/schema_contract.yml`: 15 canonical staging tables (CRM 6, billing 4, ledger 3, rates 2), each with grain, primary key, typed columns, nullability, allowed values or regex patterns, and foreign keys. `scripts/contract_check.py` validates it against a JSON Schema plus cross-reference rules a schema can't express (keys exist, primary keys not nullable, foreign keys point at the target's primary key with matching types), generates `data_dictionary.md`, and fails if the contract's meaning changes without a version bump and a changelog entry. Comment-only edits don't need a bump: the comparison is on the parsed YAML.
**Options considered / pushback:** The plan contradicted itself. Stage 1 lists `amount_minor` on ledger tables, but Stage 4 says staging converts all amounts to major units. Went with Stage 4: the canonical shape is `amount` + `currency`, and minor units live only in the raw schemas. Also added `dispute_type` (dispute vs return), which the dispute/return rate metric needs but the plan's column list missed.
**Problem → fix:** The JSON Schema caught a bug in the contract on the first run: in YAML inline maps, an unquoted description with a comma ("Account the contact belongs to, if associated.") silently becomes an extra key. `additionalProperties: false` flagged it. Fix: quote those two descriptions. Caught by `make contract-check` before any test of the checker itself was trusted.
**Numbers:** 15 tables, 24 checker tests (18 of them negative: each proves a broken contract is rejected), Gate 1 warm run 7 s.
**Quotable line:** "My contract validator's first catch was a bug in my contract."
**Evidence:** `contract/data_dictionary.md` (Gate 1 sign-off material: the canonical tables, readable).
**Generic vs specific (#skill):** generic: contract format, JSON Schema, checker, version-bump rule, dictionary generator. Specific: the 15 tables, enums (rails, corridors, failure reasons), the payments conventions.
**Tags:** #article #skill

## 2026-11-23 · Stage 1 · Gate 1 passed, and a tag in the wrong place
**Type:** gate-pass
**What happened:** CI went green on all four jobs (lint, secrets, contract-check, unit) and PR #2 was merged and tagged `gate-1`. On the way, the agent's own command chain misfired: a branch-protection API call failed (`-f strict=true` sends the string "true", not a boolean), the merge was skipped as it should have been, but a `;` later in the same command let the tagging steps run anyway. `gate-1` was created and pushed on the Stage 0 commit. Caught immediately from the output, deleted locally and on GitHub, and redone with every step chained by `&&` plus an explicit check that the tagged commit contains the contract.
**Why it matters:** A tag is a claim ("this commit passed Gate 1"). A wrong tag is a false claim, the exact thing the gates exist to prevent.
**Problem → fix:** wrong tag target → delete and recreate after verifying the commit's contents. Lesson: in a chain of irreversible steps, never mix `;` with `&&`; and verify what you're about to label before labelling it.
**Quotable line:** "The gates were fine. My shell punctuation wasn't."
**Evidence:** PR #2, tag `gate-1` on `41231ce`.
**Tags:** #x #skill

## 2026-11-23 · Stage 2 · The hub: one readable map file per CRM
**Type:** milestone
**What happened:** Wrote `mappings/crm/hubspot.yml` and `scripts/compile_mappings.py`. The compiler checks the map against the contract (every canonical column present, every canonical value one the contract allows, `supported: false` only on optional tables, valid timezones and transforms), then writes the six staging models, a dbt sources file, dbt tests derived from the contract (not-null, unique, accepted values, relationships) and `int_crm__unmapped_values`. A real `dbt build` on a hand-made fixture with dirty rows built all 7 models; 43 of 44 tests passed, and the 1 failure was the fixture's deliberately unmapped lead source (`EMAIL_MARKETING`), which also showed up in the unmapped-values model with its row count, next to an unmapped country (`Atlantis`).
**Why it matters:** This is the swap mechanism. When a new CRM's values don't match, the system says exactly which value, in which column, how many rows, before anything reaches a dashboard.
**Options considered / pushback:** sqlfluff's dbt templater (in the plan) needs a live database connection just to lint, which would make the CI lint job depend on Postgres and credentials. Switched to the jinja templater with dbt built-ins: same SQL rules, no database; `dbt parse` separately proves sources, refs and tests resolve. Two sqlfluff rules were configured, not silenced wholesale: keyword names the contract deliberately uses (`name`, `domain`, `stage`, ...) are allowed, and ST06 (column ordering) is off because staging columns must follow contract order.
**Problem → fix:** sqlfluff flagged quoted `"timestamp"`/`"value"` as unnecessary. Rather than guess, tested against Postgres 17: non-reserved keywords work unquoted, reserved words (`order`) don't. The compiler now quotes only Postgres reserved words.
**Gap noted for Stage 4:** contract regex patterns (country codes, currencies, corridors) have no dbt test yet, so `Atlantis` passes through staging. Stage 4 adds a generic pattern test.
**Numbers:** 1 map (6 entities, 5 value maps), 9 generated files, 30 compiler tests (22 rejections), 54 tests total, Gate 2 run 19 s.
**Quotable line:** "Unmapped values aren't errors to hide. They're the to-do list for the next CRM."
**Evidence:** `mappings/crm/hubspot.yml` (Gate 2 sign-off: is it understandable?), `mappings/README.md`.
**Generic vs specific (#skill):** generic: map format, compiler, unmapped-values model, contract-derived tests, README. Specific: HubSpot's raw shape and value lists.
**Tags:** #article #case-study #video #skill

## 2026-11-23 · Stage 2 · Gate 2 passed and merged
**Type:** gate-pass
**What happened:** CI green on all five jobs (lint, secrets, contract-check, unit, compiled-up-to-date). PR #3 merged and tagged `gate-2`; `compiled-up-to-date` added to the required checks. The tag push hit a transient macOS keychain error again; a retry worked.
**Evidence:** PR #3, tag `gate-2` on `b4fa09d`.
**Tags:** #skill

## 2026-11-24 · Stage 3 · A synthetic company with a past, and an answer key
**Type:** milestone
**What happened:** Built the generator: a simulated SendFast (leads, deals with slips and stage loops, onboarding, usage with S-curve ramps, power-law volume, weekly/payday/December seasonality, churn hazards, pricing with effective dates, FX with an NGN devaluation, disputes 30-90 days late, Stripe-shaped invoices with min-commit true-ups). It lands the data the way each source really would: HubSpot with internal codes, free-text countries and naive New York timestamps; Stripe with minor units, Unix time and lower-case currencies; the ledger with `ngn`/`₦`, legal-name variants and orphan merchants. The answer key computes all 19 golden metrics from the generator's truth, after the exclusions correct cleaning must make, with each metric's definition written next to its value.
**Why it matters:** Stage 5 will compare the warehouse against this key. Every definition is now fixed before any SQL exists, so the SQL has to match the definition, not the other way round.
**Numbers:** full scale: 4,000 leads, 1,221 deals, 373 billing customers, 500,059 transactions, 15 raw tables; generate + load 7.8 s (limit 300 s). Identity match rate 98%. 26 generator tests; 76 tests in total. The Stage 2 HubSpot staging models, run by dbt on this generated data: 44/44 contract tests pass, 0 unmapped values.
**Quotable line:** "The answer key was written before the warehouse. The warehouse has to earn it."
**Evidence:** `generator/answer_keys/scale_1.json`, `docs/evidence/gate-3/*.png`.
**Generic vs specific (#skill):** generic: world -> raw emitter -> answer key -> raw-only story detectors; seeded independent RNG streams; determinism by hashing the exact bytes loaded; charts for a realism sign-off. Specific: the payments business model, corridors, rails, Stripe/HubSpot shapes.
**Tags:** #article #case-study #video #book #skill

## 2026-11-24 · Stage 3 · The first charts looked fake, so the company got a past
**Type:** problem-fix
**What happened:** The first profile charts showed volume and revenue starting from zero in early 2025: a company that didn't exist until the data began. Nobody would believe it. Fix: simulate 12 extra "warm-up" months before the data window, so customers already exist on day one. The CRM keeps its full history (as CRMs do); the ledger, invoices and FX hold the 24-month window. Metrics that follow an account from go-live only use accounts that went live inside the window.
**Why it matters:** "Looks real" was the owner's sign-off question, and the chart answered it before the owner had to.
**Problem → fix:** symptom: volume chart starting at $0 and a meaningless 10% failure spike in the first month (tiny sample). Root cause: simulation start = data start. Fix: `warmup_months: 12`. Caught by looking at the Gate 3 charts, not by any test.
**Quotable line:** "Synthetic data that starts on the first day of the dataset is a company with no past."
**Tags:** #linkedin #article #skill

## 2026-11-24 · Stage 3 · Tuning a story to one seed is cheating; test it across seeds
**Type:** pushback
**What happened:** Each planted story has a detector that reads only the raw tables and, where it can, searches for the story instead of being told where it is (the spike detector scans every corridor, rail and month). Three stories failed along the way: partner revenue (one whale account decided a mean), slow activation (too weak), and the pricing-change cohort, which flipped from pass to fail twice as unrelated changes reshuffled the random numbers. That was the warning sign: the agent was tuning to one seed. Fixes were structural, not numeric luck: median instead of mean per account; referred customers bigger and stickier; the price rise as a churn shock. Then every story was checked on six seeds; all six were detected on all six seeds.
**Why it matters:** A demo story that only appears for one random seed is a coincidence, not a finding. The dashboard's insights have to survive a re-roll.
**Options considered / pushback:** Lower the detection thresholds (rejected: thresholds were set before the results; moving them would be fitting the check to the data).
**Numbers:** 6 seeds x 6 stories = 36/36 detected. Pricing cohort month-12 activity 19-41% vs ~50-100% for other cohorts.
**Quotable line:** "If your planted story disappears when you change the seed, you didn't plant it. You found it by accident."
**Tags:** #linkedin #x #article #book #skill

## 2026-11-24 · Stage 3 · Exception: a Stage 2 test changed (pending owner review)
**Type:** decision
**What happened:** `test_timestamps_are_converted_from_map_timezone` asserted the HubSpot map's old timezone (`UTC`). The map deliberately moved to `America/New_York`, because HubSpot now lands naive local timestamps. The test was rewritten to read the timezone from the map and to check that a different timezone changes the SQL too: stricter, not weaker. Rule 1a needs owner approval for any test change at a gate, so it is listed under "Exceptions pending owner review" in `docs/gates/log.md`.
**Tags:** #skill

## 2026-11-24 · Stage 3 · Other deviations
**Type:** decision
**What happened:** (1) Billing and ledger ids are opaque hashes; the first draft built them from CRM ids, which would have let identity resolution "cheat". (2) Close-date-before-create dirty rows are a fixed count (at least 2), not a coin flip, so the 0.1 CI scale always contains them; this surfaced when the dirty-rows test found zero at scale 0.1. (3) The ruff line limit stayed at 100: 125 long lines were fixed in the code (formatter plus value-preserving string splits, verified by the answer keys not changing), not by raising the limit. (4) `deploy/sql/roles.sql` moves to Stage 4, where dbt first needs the `transformer` role.
**Tags:** #skill

## 2026-11-24 · Stage 3 · Owner decision: UTC everywhere
**Type:** decision
**What happened:** After Gate 3 the owner ruled: "timezones should always be UTC everywhere." The generator had made HubSpot land naive New York local times, to exercise time-zone conversion. That was reversed: HubSpot timestamps are now naive UTC (the dirty row is the missing zone marker, not a different zone), the map declares `UTC`, both Postgres servers and Metabase's JVM are pinned to UTC, and the rule is now locked decision D15 and agent rule 14. The pending test exception was withdrawn by restoring the test, since its reason no longer exists.
**Why it matters:** Mixed time zones are where revenue dashboards quietly disagree with finance: a transaction at 23:30 in Lagos lands in a different day, month or quarter depending on who asks. One zone end to end removes that whole class of bug.
**Options considered / pushback:** Keep a local-time source to show the compiler converting it (rejected by the owner: the realism isn't worth a second zone in the system). The compiler still supports `timezone:` in a map, as the way a future CRM's local times get converted to UTC at the door.
**Numbers:** all 6 stories still detected on all 6 seeds; answer keys regenerated.
**Quotable line:** "Pick one time zone. Then pick UTC."
**Tags:** #linkedin #x #skill

## 2026-11-24 · Stage 4 · Pricing keyed by the billing customer (contract 2.0.0), pending owner review
**Type:** decision
**What happened:** The contract keyed per-account pricing by CRM account. About 2% of customers can't be matched from CRM to billing (no Stripe id on the CRM record, no domain), so their pricing, and so their usage and FX-margin revenue, could never be found. The agent asked the owner which key to use; the owner declined the question and said to resume. The agent went ahead with its recommended option and flags it here for the owner to confirm or reverse: pricing lives with billing, keyed by the Stripe customer id. That is a breaking contract change (2.0.0, changelog entry, HubSpot map bumped).
**Why it matters:** Revenue must not depend on whether the CRM is tidy. Billing knows who pays and at what price; the CRM only adds context.
**Options considered / pushback:** Keep the CRM key and treat unmatched customers' usage revenue as unknowable (understates revenue by the unmatched share and blames the dashboard for a data-entry gap).
**Tags:** #case-study #skill

## 2026-11-24 · Stage 4 · Transformations: 196 dbt nodes green, and the marts already agree with the answer key
**Type:** milestone
**What happened:** Hand-written staging for billing, ledger and rates (minor units to major by currency exponent, Unix time to UTC, `ngn`/`₦` to NGN, website to domain); intermediate identity map (explicit Stripe id, then unique domain, else unmatched; test, internal and orphan exclusions), stage transitions, transactions enriched with USD at the day's FX rate and the pricing effective that day, and account lifecycle; marts (dim_accounts, dim_reps, dim_date, leads funnel, opportunities, stage transitions, account daily, revenue monthly, revenue bridge, cohort retention, account health). Every staging table's tests now come from the contract, including regex patterns (the Stage 2 `Atlantis` gap is closed). Roles via `deploy/sql/roles.sql`: dbt runs as `transformer`; `bi_reader` was checked to read the marts and nothing else.
**Why it matters:** Before any golden check exists, 9 metrics computed from the marts already equal the answer key exactly (TPV, net revenue, platform MRR, failure rate, win rate, sales cycle, revenue at risk, lead conversion, pipeline created). Two independent implementations of the same written definition agreeing is the point of writing the definition first.
**Problem → fix:** (1) `trailing` is a reserved word in Postgres, so it can't name a window: renamed. (2) sqlfluff couldn't render the project's own macros: pointed its jinja templater at `dbt/macros`. (3) Keyword identifiers (`year`, `lines`, `usage`, `accounts`) renamed, not whitelisted. (4) `make db-roles` echoed (synthetic) passwords: silenced. (5) Three tests pinned version numbers the 2.0.0 bump moved; made version-relative and logged for owner review.
**Numbers:** 196 dbt nodes (models + tests), 0 failures, at full scale and at 0.1; full `dbt build` ~20 s at 500k transactions; identity match rate 98%.
**Quotable line:** "Nine metrics matched the answer key to the cent before the golden check was even written."
**Generic vs specific (#skill):** generic: contract-derived dbt tests, identity map pattern (explicit id then unique domain), exclusions as one macro, a role script using psql \gexec, an at-risk rule shared by answer key and mart. Specific: payments revenue components, corridors, Stripe/ledger shapes.
**Tags:** #linkedin #article #case-study #skill

## 2026-11-24 · Stage 4 · Gate 4 passed in CI, merged, and two exceptions approved
**Type:** gate-pass
**What happened:** All 7 CI checks green on PR #6 (lint, secrets, contract-check, unit, compiled-up-to-date, generator, integration). Merged to `main` and tagged `gate-4` on `e6b3787`; `integration` is now a required check. The owner approved both items left pending: contract 2.0.0 (pricing keyed by the billing customer) and the three version-relative test changes. Both are logged as approved exceptions in `docs/gates/log.md`.
**Why it matters:** The decision the owner declined to make mid-stage (which key pricing hangs off) got an explicit yes at the gate. Going ahead with a flagged recommendation worked, but only because the flag forced a review before the next stage built on it.
**Evidence:** PR #6, tag `gate-4` on `e6b3787`, `docs/gates/log.md`.
**Tags:** #skill

## 2026-11-24 · Stage 5 · The metric dictionary and a golden check that reads what BI reads
**Type:** milestone
**What happened:** `metrics/metrics.yml` holds the 19 golden metrics in the PLAN format (label, definition, grain, unit, mart, column, owner, edge cases, golden block). Each definition is copied word for word from the answer key, and `scripts/golden_check.py` fails if they ever differ, if a metric is missing or extra, or if the spec's dates drift from the key's meta. Each metric's golden query runs as `bi_reader` (the marts only, what Metabase will see), in a read-only UTC session. Its `value` and every other column it returns (counts, revenue components) are compared with the key field of the same name. A mismatch prints metric, expected, actual, tolerance and the exact SQL run. Wired into `make golden`, `make gate-5` and the CI integration job (scale 0.1 key). 23 unit tests check the comparison: tolerance edges, nulls, wrong row counts, unknown columns, map-valued metrics, drift.
**Why it matters:** Rules live in the marts (exclusions, revenue components, at-risk flag, cycle and activation days, churn type). A golden query only filters and aggregates mart columns. So the check proves the marts, not a second copy of the logic hidden in the checker.
**Options considered / pushback:** A one-row-per-metric "KPI mart" that the check just reads (rejected: the check would prove a table built to pass it, and the printed SQL would explain nothing). Tolerances were fixed before the first run: 1e-6 for ratios (the key's rounding), one cent for money, exact for days and counts. They weren't touched after the results came in.
**Numbers:** first run at full scale: 17/19. The two failures were the gaps predicted at Stage 4.
**Generic vs specific (#skill):** generic: spec copies the key's definitions and the checker enforces it; parameters from a `periods` block checked against the key's meta; side columns compared by name; checker connects as the BI role. Specific: the 19 payments metrics and their queries.
**Tags:** #article #case-study #skill

## 2026-11-24 · Stage 5 · Two metrics the warehouse can't know, and a CI scale that hid them
**Type:** problem-fix
**What happened:** Activation days (22.5 vs 22.0, 118 vs 121 accounts) and 12-month revenue by lead source (inbound, partner and unknown off) failed at full scale. Root cause, checked by re-running the generator's truth under each candidate definition: the key used hidden truth for the 7 customers (2%) with no CRM match. The warehouse can't know their won date or lead source. With them excluded from activation and counted as `unknown` for lead source, the generator's truth equals the marts exactly, every bucket to the cent. The owner chose that definition, and the key was changed with approval (logged in `docs/gates/log.md`). The marts and the SQL were not changed.
**Surprise:** at scale 0.1 (the CI scale) all 19 passed before the fix. The single unmatched customer there happens to fall in neither cohort. CI alone would have shown green.
**Why it matters:** An answer key computed from ground truth can quietly expect knowledge no warehouse has. The fix belongs in the definition ("what can the business actually know?"), not in a tolerance wide enough to hide 3 accounts.
**Options considered / pushback:** Drop unmatched customers from both metrics (also passes, but loses 2 customers' revenue from the lead-source view). Improve identity matching to recover them (the 98% match rate is a deliberate part of the data). Widen the tolerance (never: rule 1a).
**Quotable line:** "The answer key knew things the warehouse never could. The fix was in the definition, not the SQL."
**Generic vs specific (#skill):** generic: when a golden metric is off by a few entities, re-run the truth under each candidate definition before touching SQL; a small CI scale can miss a cohort-level bug, so the full-scale local gate is the real one. Specific: unmatched billing customers and CRM-only fields.
**Tags:** #linkedin #x #article #book #skill

## 2026-11-24 · Stage 5 · Gate 5 passed in CI and merged
**Type:** gate-pass
**What happened:** All 7 CI checks green on PR #7. The integration job's new golden step printed 19/19 against the scale 0.1 key (checked in the job log, not assumed from the green tick). Merged to `main` and tagged `gate-5` on `8526e8f`, after checking that the merged commit carries `metrics/metrics.yml` and `scripts/golden_check.py`.
**Follow-up decision:** the owner asked whether the 7 unmatched customers should get matching CRM records instead. Answer: no. They are already handled (revenue fully counted; excluded or `unknown` only where CRM data is needed), and an imperfect match rate is a deliberate test of the dashboard against an untidy CRM. The owner agreed to leave them.
**Evidence:** PR #7, tag `gate-5` on `8526e8f`, `docs/gates/log.md`.
**Tags:** #skill

## 2026-11-24 · Stage 6 · Metabase rebuilt from the repo in 23 seconds, and three-way golden numbers
**Type:** milestone
**What happened:** `scripts/metabase_bootstrap.py` builds the whole Metabase layer from the repo on an empty app DB: first-run setup with the setup token, report time zone UTC, the data DB as `bi_reader` (analytics schema only), 7 collections, a view-only group and its API key for the proxy (written to the gitignored `.env.metabase`), 38 native SQL cards from `metabase/cards/*.sql`, 19 golden cards generated from `metrics/metrics.yml`, 4 models, 3 measures, and the 4 D10 dashboards from `metabase/dashboards/*.yml` with cross-filters and drill links to Account 360. It then runs every dashboard card with its default filters, and proves the proxy key is view-only: it runs a saved card, and ad-hoc SQL and card creation are refused (403). `metabase/parameters.yml` is the shared parameter contract: every card and filter uses those 7 names and types, and the bootstrap refuses anything else. `golden_check.py --metabase` adds the third source: each metric's golden card, and for 13 metrics the actual dashboard card a user sees (run with the golden filters through the proxy key), must agree with the key and the marts. `metabase` CI job runs the same compose stack.
**Why it matters:** Nothing in Metabase is hand-made, so the cloud move (Stage 10) is the same command against another URL. And the number on the dashboard tile is checked, not just the number in the warehouse.
**Options considered / pushback:** Card SQL may only filter and aggregate mart columns (rule 4). Two rules that would have lived in card SQL moved into `dim_accounts` instead: `activation_speed` (dbt var `activation_slow_days: 45`) and `net_revenue_first_12m_usd`. The new column reproduces the lead-source answer key to the cent. The PLAN's `[verify]` on the setup API was checked against the pinned instance's own OpenAPI spec (`/api/docs/openapi.json`), not memory: `/api/setup` still takes a setup token; v0.64 adds first-class measures (`/api/measure`). The optional SDK spike was skipped (it never changes D1).
**Numbers:** fresh bootstrap 23 s at full scale (limit 180 s); a rerun: 81 objects unchanged, 0 changes; 35 dashboard cards run clean; three-way golden 19/19 at scale 1.0 and 0.1; 134 unit tests.
**Quotable line:** "The number on the dashboard tile is tested against the answer key, not just the number in the warehouse."
**Generic vs specific (#skill):** generic: content as code (cards with front matter, dashboards as YAML), a parameter contract enforced at build time, upsert by name with format-neutral comparison so reruns are no-ops, generated golden cards, proxy key proven view-only by trying to misuse it, smoke-run every dashboard card. Specific: the 38 payments cards and four pages.
**Tags:** #linkedin #article #case-study #video #skill

## 2026-11-24 · Stage 6 · What broke on the way (and one bug only a screenshot found)
**Type:** problem-fix
**What happened:** (1) v0.64 stores native queries in MBQL 5 (stages, template tags as a list), so comparing what was posted with what was read back made every rerun an "update"; the bootstrap now posts MBQL 5 and compares a format-neutral fingerprint. (2) Data permissions "changed" on every run: Metabase stores `create-queries: no` by leaving the key out. (3) `MB_ADMIN_EMAIL` is a real Metabase setting name, so the bootstrap's variables became `MB_BOOTSTRAP_*`. (4) A measure update needs a `revision_message`. (5) The first full `make gate-6` failed at the last step with 401: make reads `.env.metabase` once at start, so after `metabase-reset` minted a new key the three-way check still held the old one. The check now reads the file the bootstrap just wrote. Whole gate rerun after the fix. (6) While taking the sign-off screenshots, Account 360 showed 275 activation days for the largest customer: it went live in February 2024, but the ledger starts 2024-11-01, so its "first payment" was clipped to the window start. Every account live before the window had a made-up activation time and `activation_speed`. No test caught it, because the golden metric and the churn-by-speed card already limit to accounts inside the window. Fixed in `int_account_lifecycle`: activation is unknown when go-live is before the window.
**Why it matters:** (6) is the case for human sign-offs. 197 dbt tests and a three-way golden check were green while a profile card showed a number nobody should trust.
**Quotable line:** "All checks green, and the first screenshot still found a wrong number."
**Generic vs specific (#skill):** generic: any metric measured from a first event is censored at the data window's start; null it for entities that began before the window. Make includes are read once per invocation. Specific: Metabase v0.64 API shapes.
**Tags:** #linkedin #x #article #book #skill

## 2026-11-24 · Stage 6 · Owner sign-off: cross-filtering screenshots
**Type:** decision
**What happened:** Gate 6 needs the owner to confirm cross-filtering on the native dashboards. Evidence is in `docs/evidence/gate-6/` (6 screenshots and a README): clicking a lead source bar filters Pipeline & funnel; clicking the USD-NGN spike filters Account health & risk to that corridor; clicking the top account opens Account 360 for it. Under the owner's standing rule, the agent saved the evidence and carried on; the owner can object afterwards.
**Tags:** #skill

## 2026-11-24 · Stage 6 · Gate 6 passed in CI and merged
**Type:** gate-pass
**What happened:** All 8 CI checks green on PR #8. The new `metabase` job's log shows a fresh bootstrap (79 objects, 10.7 s), a rerun with no changes and the three-way golden check at 19/19 on the 0.1 key. Merged and tagged `gate-6` on `c7a081b` after checking the merge commit carries the cards, dashboards, scripts and evidence. `metabase` is now a required check on `main` (8 in all). The tag push hit the credential flake once; a retry worked. Owner sign-off evidence: `docs/evidence/gate-6/`.
**Evidence:** PR #8, tag `gate-6` on `c7a081b`.
**Tags:** #skill

## 2026-11-24 · Stage 7 · Owner decision: the chart library
**Type:** decision
**What happened:** The owner named the two candidates held back since planning: shadcn.io charts (primary) and EvilCharts' ECharts components (secondary). The agent checked both against the plan's five criteria from the sites themselves and npm, and recorded the table in PLAN.md (Stage 7, D9). Primary: funnel, waterfall and Sankey are native; the heatmap is calendar-only, so the cohort heatmap is our own small component. Secondary is Apache ECharts underneath, so it doubles as the plan's fallback.
**Surprise:** shadcn.io's install command carries the account holder's personal token. The agent must never handle a credential, so the owner runs the chart installs once; after that the code is ordinary source in the repo and CI needs nothing.
**Options considered / pushback:** Plain shadcn/ui charts (Recharts) were not on the owner's list. ECharts alone covers every type but looks stock without heavy theming.
**Generic vs specific (#skill):** generic: an install step that needs a personal account is a human step; schedule it, write the exact command, and keep the result as source so CI never needs the account. Specific: the two libraries.
**Tags:** #article #skill

## 2026-11-25 · Stage 7 · The shadcn.io charts are in
**Type:** milestone
**What happened:** The owner signed in to shadcn.io and pasted the install commands; the agent ran them (pinned `shadcn@4.23.0`, not `@latest`), adding the Sankey and line charts with the same token so all eight planned types landed in one install: funnel, waterfall, Sankey, line, bar, sparkline, heatmap, ring. The kit is bklit-ui (MIT) ported onto `@tanstack/charts`: 786 source files, 5.7 MB, under `web/src/components/ui/charts/`, plus one sample per chart. New npm packages pinned exactly; all at least 7 days old. Before committing, the repo was grepped for the token: 0 files contain it, and `components.json` holds no registry credentials. All eight samples render under React 19 with zero console errors (`docs/evidence/stage-7/installed-charts-smoke.png`). The vendored kit is excluded from ESLint and prettier: we wrap it, never hand-edit it; reinstalling updates it.
**Problem → fix:** (1) The first install sent all eight URLs as one argument: zsh doesn't word-split a variable, and the registry answered "Invalid token", which pointed at the wrong cause. A real array fixed it. (2) ESLint was told to ignore the kit, but the pre-commit hook passes files by name, and ESLint's "file ignored" warning tripped `--max-warnings=0`; the hook now excludes the path too.
**Watch:** the bundle grew from 69 kB to 323 kB gzipped with every sample on one page; pages will load their charts lazily.
**Tags:** #skill

## 2026-11-25 · Stage 7 · The cohort heatmap lied about recent cohorts (right-censoring)
**Type:** problem-fix
**What happened:** The first Revenue page said "Accounts live in 2025Q4 keep 10% of logos at month 12". An account that went live in December 2025 reaches month 12 only in December 2026, after the as-of date, so `fct_cohort_retention` was dividing by the whole cohort while only the oldest accounts could appear in late months. Every late cell of every recent cohort understated retention. No test caught it; the insight title did, because it picked the most extreme cell. Fix in the mart: `is_complete` is true only when the cohort's latest go-live month plus the months-since-live is on or before the as-of month; the heatmap card shows complete cells only. After the fix the title found the planted story itself: 2025Q1 keeps 31% at month 12 (answer key 0.310345) vs 72% for other quarters.
**Why it matters:** Second time in this build (after activation days at Stage 6) that a data-window edge produced a confident wrong number. Both were found by looking at an insight on screen, not by a test.
**Generic vs specific (#skill):** generic: any "months since X" metric is right-censored near the as-of date; flag complete cells in the mart and never let a viz render incomplete ones as values. Specific: go-live cohorts.
**Tags:** #linkedin #article #skill

## 2026-11-25 · Stage 7 · Owner audit: titles must hold under any filter, and charts should explain themselves
**Type:** pushback
**What happened:** The owner asked for an audit of titles and richer tooltips. Switching 8 filter combinations on both pages showed titles that were true only at the default view: comparing a single source with itself ("Partner deals win least yet hold the most"), win shares for deals too young to close (Sep 2026), "$0 open pipeline" as "the most", rankings from a handful of deals, "0% past due" as a finding, and a cohort chart that ignored every filter. Fix: title logic moved into pure functions (`web/src/insights/`) with fairness rules (at least 2 groups with 10+ records before ranking; still-open share above 35% reported instead of win shares; no highlight when there is nothing to flag), each audit failure now a test. Filters wired where meaningful (cohort chart by segment/lead source through a new account x month mart; days in stage by segment; lead conversion by segment and rep); charts that truly can't apply a filter say "Not affected by ...". Every chart got a detailed tooltip, including the owner's example: a cohort cell shows accounts that went live, still active, revenue that month and to date, NRR and the calendar window.
**Evidence:** cohort refactor verified identical (116 rows, 0 differences); 41 web tests.
**Generic vs specific (#skill):** generic: insight titles need sample-size, censoring and degenerate-group rules, tested like any logic; label ignored filters instead of silently ignoring them. Specific: the pipeline and revenue findings.
**Tags:** #linkedin #article #skill

## 2026-11-25 · Stage 7 · Leakage and decay: the owner spots what the page was missing
**Type:** pushback
**What happened:** The owner pointed out that the Pipeline page showed neither deal decay nor leakage. Re-reading the plan, the agent had also dropped two items it does ask for: a lead -> opportunity -> won funnel and a velocity breakdown. The agent proposed four charts and said what the data cannot show (win rates don't fall with deal age, almost no stalled deals, close-date pushes aren't recorded). The owner declined planting a decay story ("we don't have to plant a story"), then improved the design mid-build: one bigger funnel starting at leads, with leakage under each step, instead of a separate leakage chart. Built that way, plus an ageing chart (open value by deal age, past close date marked) and a velocity table (open deals x average won x win rate / cycle, by segment).
**Problem -> fix:** following leads through the funnel needs the same people, but the CRM contract has no lead id on the opportunity. A converted lead is matched to the opportunity of the same account created on the conversion date (1,193 of 1,193 match one to one here, tested for uniqueness). That is an assumption to verify against a real CRM at the swap (Stage 8).
**Numbers:** 1,529 leads -> 96 won in 12 months; negotiation leaks most ($5.7M); $5.3M of open pipeline is over 90 days old; velocity $47,050.45 a day, equal to the golden metric.
**Quotable line:** "Two charts became one better one: the funnel already knew where it leaked."
**Generic vs specific (#skill):** generic: check a page against the plan's list before calling it done; put leakage on the funnel itself; say what data can't show instead of charting it. Specific: the lead-to-deal match rule.
**Tags:** #linkedin #article #case-study #skill

## 2026-11-25 · Stage 7 · Owner decision: name first, finding second, explanation third
**Type:** decision
**What happened:** The plan said chart titles should state the insight. In use, the owner found long sentence titles hard to scan: "these have to have recognizable titles that somebody can easily see", like the scorecards. Every chart card now reads: a short name ("Sales funnel", "Cohort retention"), the computed finding under it, then a small note saying what is measured. PLAN.md Stage 7 updated.
**Why it matters:** A headline that changes with every filter can't be the thing a reader navigates by. Names are stable landmarks; findings move underneath them.
**Quotable line:** "Titles are for finding the chart. Insights are for reading it."
**Generic vs specific (#skill):** generic: name / finding / note hierarchy for every chart card. Specific: the names chosen.
**Tags:** #linkedin #x #skill

## 2026-11-25 · Stage 7 · Owner: make it a dashboard, not a presentation (Group by)
**Type:** decision
**What happened:** The owner asked to regroup Sales velocity, then Deal outcomes too: "we can have more of a dashboard than a presentation, because you allow people to interact with it better". Both cards now switch between segment, lead source, rep, team and industry (country left out: 3 of 12 countries have under 10 closed deals). The choice is kept in the URL beside the filters.
**How:** each card returns every grouping in one result (a `dimension` column), so the shared filter contract didn't change and the switch is instant. Groups under 10 closed deals are dimmed and never ranked; dimensions with more groups than the palette has hues stay neutral, with only the flagged group coloured. "Channel outcomes" is renamed "Deal outcomes".
**Numbers:** velocity across all groups still equals the golden $47,050.45; every grouping accounts for all 453 deals.
**Quotable line:** "A presentation answers the question you picked. A dashboard answers the one the reader has."
**Generic vs specific (#skill):** generic: return all groupings in one card and switch client-side; keep view choices in the URL; never cycle colours past the palette. Specific: the five dimensions.
**Tags:** #linkedin #x #article #skill

## 2026-11-25 · Stage 7 · Owner: focus the best performer, and let a click change the focus
**Type:** decision
**What happened:** Deal outcomes highlighted the weakest group. The owner asked for the best performer by deals won as the default, and for the summary cards to act as a selector: click one, it takes the highlight and everything else fades back. Built: default focus = most deals won (value breaks ties, missing CRM values never rank); a click focuses a group, the finding and the "where lost deals stopped" note follow it, and the choice is in the URL. Changing the grouping or a filter that removes the group falls back to the default.
**Why it matters:** The default view should say who is doing well; the reader chooses who to inspect.
**Generic vs specific (#skill):** generic: summary cards double as the chart's selector (buttons with pressed state), with the selection in the URL. Specific: "best" = deals won.
**Tags:** #article #skill

## 2026-11-25 · Stage 7 · Interactivity, the last two pages, and the static demo
**Type:** milestone
**What happened:** The owner asked for Power BI-style interactivity, then "execute until you're done". Built: cross-filtering (click a lead source, rep, segment or corridor; a chip clears it), a deals drill-through, account names that open Account 360, and a data view with CSV download on every chart. Added Account health & risk (7 charts, the owner-approved list) and Account 360 (profile, revenue, volume, health, a dated timeline from lead to risk, deals). Static demo mode: an exporter runs every card for every period and single filter through Metabase with the view-only key; the site reads those files and holds one filter at a time. Playwright covers the four pages and the interactions; Lighthouse accessibility is checked per page; CI gained `web` and `e2e` jobs.
**Problem -> fix:** (1) The chart kit has no click events: our wrappers remember the hovered datum and treat a click as "filter by it". (2) Smoothed line charts drew dips either side of the corridor spike that were not in the data; lines are now straight. (3) The snapshot export takes ~10 minutes at full scale (4,969 card runs, 4.1 MB), ~4 at the CI scale.
**Numbers:** all four pages score 100 on Lighthouse accessibility; 8 end-to-end tests with zero console errors; all six planted stories visible.
**Quotable line:** "A smooth curve is a claim about data you don't have."
**Generic vs specific (#skill):** generic: card-per-preset snapshots for a database-free demo; click-to-filter on top of a chart kit via the tooltip datum; never smooth sparse time series. Specific: the pages.
**Tags:** #linkedin #article #case-study #video #skill

## 2026-11-25 · Stage 7 · Gate 7, loop 1: the unit runner ran the browser tests
**Type:** problem-fix
**What happened:** The first full `make gate-7` failed in `web-check`: Vitest's default pattern also matched `web/e2e/pages.spec.ts` and Playwright refused to be called from it. Unit tests had passed only because they were last run before the e2e file existed. Fix: Vitest includes `src/**/*.test.ts` only; the browser tests run through Playwright. Whole gate rerun.
**Tags:** #skill

## 2026-11-25 · Stage 7 · Gate 7, loops 2 and 3 attempts: the bootstrap's 3-minute limit, on a starved laptop
**Type:** problem-fix
**What happened:** Two full local `make gate-7` runs failed at the Metabase bootstrap time limit (180 s): 230 s, then 209 s. The same step took 23-51 s earlier the same day. First run: the Mac went into idle sleep during the bootstrap (pmset log: sleep 13:09 UTC, wake 13:38; matching 30-minute gap in the Metabase log); rerun with `caffeinate`. Second run, awake: Metabase startup took 2.9 minutes instead of about 40 s, one dashboard save 12.8 s, with swap at 16.2 of 17.4 GB, load average 15 on 8 cores, and about 14 containers from other projects sharing Docker's 5.8 GB. The limit was not changed. The agent pushed the branch so CI (a clean machine) could check the same gate, and asked the owner before touching other projects' containers.
**Why it matters:** A timing gate measures the machine too. The honest fix is the environment, not a bigger number.
**Generic vs specific (#skill):** generic: before blaming code for a timing failure, check sleep logs, swap and neighbouring containers; never raise a gate's limit to pass it. Specific: Metabase on a laptop.
**Tags:** #skill

## 2026-11-25 · Stage 7 · Green browser tests, useless screenshots
**Type:** surprise
**What happened:** CI passed all 10 checks on PR #9 (cb7d7c5); in its logs the Metabase bootstrap took 14.3 s against the 180 s limit, the 8 browser tests passed and Lighthouse accessibility was 100 on all four pages. Looking at the local screenshots meant for the design sign-off, though, bars were half grown and lines drawn only to February: the test captured the charts mid-animation. They also came from a snapshot built on 0.1-scale data, while the evidence notes claimed full scale. Neither was visible to any check, since the tests assert that charts exist and the console is clean. Fix: the screenshot test asks for reduced motion and waits for animations to finish; the snapshot was re-exported at full scale and all six planted stories checked by eye in the new images.
**Why it matters:** An evidence file nobody opens proves nothing. Look at every image before asking someone to approve it.
**Generic vs specific (#skill):** generic: wait for animations before visual captures; stamp or check the data scale behind any evidence. Specific: the chart kit's wipe-in animations.
**Tags:** #skill

## 2026-11-26 · Side branch · The same dashboard without Metabase
**Type:** decision
**What happened:** The owner asked whether dbt and Metabase are necessary, then asked for a second version of the dashboard without Metabase on its own port, and approved the design ("go"). Built on branch `local-direct-postgres`: a small server with the same API runs `metabase/cards/*.sql` in Postgres as `bi_reader`; the web app is unchanged (`make dev-direct`, :5174). `scripts/compare_direct.py`: 50 cards, 229 comparisons, 0 differences. Median of 5 unfiltered runs on six queries: 0.20-0.28 s through Metabase, 0.004-0.031 s direct, on the same Mac.
**Options considered / pushback:** Copy the project (rejected: drift). Use the static snapshot (rejected: still exported through Metabase, one filter at a time). Metabase stays the official path (D1); dropping it is a separate, later decision. Not merged, not part of any gate.
**Why it matters:** Because every query lived in the repo as SQL, removing the BI layer from the read path was a small change that could be proven identical.
**Generic vs specific (#skill):** generic: keep card SQL in files with a thin parameter syntax, so the query runner can be swapped and diffed. Specific: Metabase template tags, type names and 2,000-row limit.
**Tags:** #skill

## 2026-11-27 · Beyond Stage 7 · Owner ideas: D3, Cube, and turning this into a product (parked)
**Type:** decision
**What happened:** After comparing a local version without Metabase (branch `local-direct-postgres`, noticeably faster) with the official one, and talking to peers, the owner said Metabase shouldn't stay just for its own sake, and raised three things:
1. **D3** for custom visuals with full control.
2. **Cube** in the role Metabase plays now: semantic layer, pre-aggregations and so on.
3. **A product:** make this process repeatable across businesses, as a development-kit style SaaS. Connect a business's real sources; mirror their structure into a development sandbox filled with synthetic data; design the dashboard there, so no real data is shared with the AI; on deploy, the same dashboard runs on production data.

The owner asked for this to be noted for building that business, and not to sprawl now. No plan, stage or tool changes.
**Agent's notes (not owner decisions):** The chart kit in use already builds on D3 modules (`d3-scale`, `d3-shape`, `d3-sankey`). Today Metabase does little semantic-layer work here: metric logic lives in dbt marts, card SQL and `metrics/metrics.yml`, and no Metabase pre-aggregation is used. Cube would sit between the marts and the app; it doesn't replace dbt. The product idea has early pieces here (schema contract, compiled CRM map, seeded generator, aggregate-only conformance in Stage 8, deploy from env). Open questions: what can be profiled from real data without leaking it; how close synthetic data must be before surprises only show in production (rule 9); how much per-business mapping can be automated.
**Why it matters:** Stages 8 (swap rehearsal) and 11 (reusable skill) are the first real test of the product idea.
**Generic vs specific (#skill):** generic: contract, mapping, synthetic mirror, conformance, deploy. Specific: payments metrics and the HubSpot map.
**Tags:** #skill

## 2026-11-27 · Beyond Stage 7 · Drop Metabase; targets, deal history and a new layout
**Type:** decision
**What happened:** The owner shared screenshots of nine pages of a sales dashboard demo. The audit found repeated metrics across its pages, and in ours two different win percentages per lead source on one page, repeated risk figures, and no overview, target or forecast. The owner approved: sales targets set in the dashboard; deal change history now; five pages (Overview, Pipeline, Team, Revenue & retention, Account health); a Stage 7B with the contract change and new answer-key entries (`docs/proposals/2026-11-27-dashboard-v2.md`). The owner decided to drop Metabase because it is slower and the dashboard should be snappy; the direct Postgres version is the way forward. The Metabase containers and the :5173 preview were stopped.
**Options considered / pushback:** Keep Metabase, or use both. The cost of dropping it: no self-serve exploration, four dashboards lost, and the proxy, snapshot export, three-way number check, gates and CI need rework. No check has been changed yet. Whether to finish gate 7 first is still open.
**Why it matters:** The read path is now chosen on measured speed (0.004-0.031 s against 0.20-0.28 s).
**Generic vs specific (#skill):** generic: audit a reference dashboard for questions answered and repeats, then check each idea against the data before promising it. Specific: payments sales metrics.
**Tags:** #skill

## 2026-11-27 · Stage 6/7 · Metabase removed from the project
**Type:** decision
**What happened:** With the owner's approval of a check-by-check table (docs/gates/log.md), Metabase was taken out. `metabase/` became `queries/`; the bootstrap, native dashboards, models and measures were deleted; the direct Postgres server became the only server and now runs on Node and the Cloudflare Workers runtime. Replaced checks: reader permissions (from the database catalog, plus one real refused write; proven to fail for an over-privileged user), three-way golden against the dashboard server (19/19), every query within 2 s (87 queries, slowest 0.07 s), golden answers on workerd. The full static snapshot export went from about 10 minutes to 23 s including the build.
**Options considered / pushback:** The first version of the direct server read SQL from disk, which cannot run on Workers; the SQL is now generated into the server bundle, never the browser. While porting tests, the agent first dropped three golden-check tests that lived in the Metabase test file; noticed and restored before running them.
**Why it matters:** One service and one database fewer, and the checks that matter (numbers, permissions, parameters) survived.
**Generic vs specific (#skill):** generic: when removing a layer, list every check it carried and say what replaces each before deleting; test that a new permission check can fail. Specific: Metabase v0.64.
**Tags:** #skill

## 2026-11-27 · Stage 7 · Gate 7 passes locally, without Metabase
**Type:** gate-pass
**What happened:** A full `make gate-7` passed on the first run after the change: gates 0-6, 124 Python, 13 server and 57 web tests, golden 19/19 against the dashboard server on Node and on the Workers runtime, slowest of 87 queries 0.20 s, 8/8 browser tests, accessibility 100 on four pages. The four evidence screenshots came out identical to those taken through Metabase. The owner's design sign-off is still to come; CI has not yet run this commit.
**Why it matters:** Identical images from a different read path are independent proof that the dashboard shows the same thing.
**Generic vs specific (#skill):** generic: screenshot equality is a cheap check when swapping a layer. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7 · Owner sign-off for gate 7
**Type:** decision
**What happened:** The owner approved the design and the planted stories from the four screenshots, and the change to the required checks on `main` (`metabase` replaced by `dashboard`; `web` and `e2e` added). Deferred to Stage 7B: a note that October's minimum-commit true-up is billed in November.
**Generic vs specific (#skill):** generic: a renamed CI job blocks merges until branch protection is renamed too. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7 · Gate 7 passed: merged and tagged
**Type:** gate-pass
**What happened:** PR #9 merged with 10/10 required checks green on `0be7c7a`; the merged tree matches that commit; tagged `gate-7` on `b625fd0`. Stage 7B branch opened.
**Generic vs specific (#skill):** generic: compare the merged tree with the approved commit before tagging. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Start: deal history already half exists, and does not add up
**Type:** surprise
**What happened:** The generator already writes close-date changes to `deal_property_history`, but for 93 of 1,221 deals (69 open, 24 with the planted bad close date) the last recorded value is not the deal's current close date. Amounts have one row per deal and never change. The proposal's test (last history value equals the current value) would fail today, so the generator has to add the missing changes and amount revisions, from a new random stream.
**Why it matters:** Slippage and pipeline movement would not reconcile on this history.
**Generic vs specific (#skill):** generic: before building on a history table, check that it ends at the current state. Specific: HubSpot property history.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decisions: test extensions, flexible targets
**Type:** decision
**What happened:** The owner approved extending two exact-list tests (see docs/gates/log.md). Asked how targets should be seeded (team quota, or each rep's own history plus growth), the owner wants the flexibility to use either, with the individual basis as the default, and targets still changeable to any amount. The agent was asked to confirm its reading before going on.
**Why it matters:** Targets need a basis choice as well as an amount, in the data, the storage and the screens.
**Generic vs specific (#skill):** generic: offer a sensible default and let the manager override it. Specific: quarterly rep quotas.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: layered targets with editable growth
**Type:** decision
**What happened:** The agent first offered a choice between team-quota and individual targets. The owner pointed out that both are normally used together: a team target sets a baseline for everybody, and individual targets are then set higher or lower. The owner asked where the 10% growth came from; the agent had picked it as a placeholder with no source and said so (won value in the generated data was about 3% lower in the latest four quarters than in the four before). Decided: layered targets; 10% is acceptable as the default if it can be edited. Rep targets are stored as baseline plus adjustment so a baseline change moves everyone.
**Options considered / pushback:** Pick one of two methods per rep; start growth at 0%.
**Why it matters:** A default that the agent invents has to be labelled as invented and be editable.
**Generic vs specific (#skill):** generic: layered defaults with overrides; state the source of every default. Specific: quarterly rep quotas.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Data layer built; sales numbers match two independent computations
**Type:** milestone
**What happened:** Contract 2.1.0 (deal history, sales targets), generator, HubSpot map, app schema with a write-only-targets role, marts and nine metric definitions. All 19 existing golden values are identical at both scales; the nine new ones match an answer key written separately in Python (28/28 at scale 1.0 and 0.1). Of 30 raw tables checked across both scales, only the deal history changed and the goals table is new; every earlier stage and close-date row is still there. Old rows for deal amounts now hold the value at creation. A target edit changes the view at once, survives a reload and rebuild, and the new role is refused outside its table.
**Options considered / pushback:** Rep attainment is very uneven (0% to 593% in July to September 2026) because won deals are few and large; reported to the owner as a design point rather than tuned away.
**Why it matters:** Writing the key without looking at the SQL makes agreement mean something.
**Generic vs specific (#skill):** generic: fingerprint raw tables before changing a generator. Specific: pipeline movement categories.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner approval: a third test edit
**Type:** decision
**What happened:** Gate 2 failed on a compiler test that expected the raw history table to leave the sources when stage history is unsupported. The new deal history reads the same table. The owner chose to add one line to the test (mark both unsupported) over splitting the raw table.
**Why it matters:** The assertion is unchanged; the test's setup follows the new map.
**Generic vs specific (#skill):** generic: two canonical tables can share one raw table. Specific: HubSpot property history.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Gates 0-6 passed without linting the new files
**Type:** surprise
**What happened:** Gate 6 passed on the data work, then the commit hook refused it: style errors in the new SQL and Python. `make lint` runs on files git already tracks, so untracked files are never checked. The same thing caused a false pass at Stage 0. After staging the files, linting was clean and gates 0-6 passed again.
**Why it matters:** A local gate can pass on code it never looked at; CI would have caught it only after a push.
**Generic vs specific (#skill):** generic: stage new files before running a file-based lint gate. Specific: pre-commit's `--all-files`.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Server: the first write path
**Type:** milestone
**What happened:** `PUT /api/targets` saves or removes one target edit as `target_writer`. With no login, it needs a local setting, a local database and a local request, and the Node server now listens on 127.0.0.1 only (it listened on every interface before). Server tests written for the endpoint (41 pass). On Node and the Workers runtime: an edit moves attainment, invalid input writes nothing, removal restores the seeded target. The writer permission check was shown to fail when the role was given one extra grant.
**Why it matters:** A write endpoint without sign-in is only safe if nothing off this machine can reach it.
**Generic vs specific (#skill):** generic: a separate role per write path; prove a permission check can fail. Specific: sales targets.
**Tags:** #skill

## 2026-11-27 · Stage 7B · The forecast, as defined, ran high every quarter
**Type:** surprise
**What happened:** Preparing the screen proposal, forecast at quarter start (stage-weighted pipeline) was above actual won in all 7 completed quarters; actual came in 11% to 66% below it. The cause has not been investigated. The definition is the approved one and is unchanged; the proposal shows the track record beside the forecast.
**Why it matters:** A forecast shown without its record would mislead the person reading it.
**Generic vs specific (#skill):** generic: backtest a forecast before putting it on a dashboard. Specific: stage-weighted pipeline.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner note: one period control, and a filter per chart
**Type:** decision
**What happened:** While reviewing the screen proposal, the owner noted: a period control that defaults to dates and can switch to week, month, quarter or year; a general filter for the page plus each chart's own filter, which detaches that chart until cleared and returns instantly. Noted only; answers to the proposal's questions are still to come, and nothing is built.
**Why it matters:** Replaces the proposed quarter picker and touches every chart, the static demo and what a target means for a non-quarter period.
**Generic vs specific (#skill):** generic: page-level filters with per-chart overrides. Specific: quarterly targets.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: how weeks count
**Type:** decision
**What happened:** The owner wants weeks counted from a chosen start date. The agent first offered two options built on weekdays and month edges, which missed the point. Decided: week 1 starts on the picked date and every week is seven days, even across a month end.
**Why it matters:** One simple rule, and weeks always compare like with like. Weeks will not add up to calendar months.
**Generic vs specific (#skill):** generic: confirm a date rule with a worked example before designing options. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: what win rate, cycle and deal size are based on
**Type:** decision
**What happened:** Instead of a fixed last-three-months comparison, the owner wants a switch: the selected period, or an adjustable number of days (default 90) ending with the period, for when a short period holds too few deals.
**Why it matters:** The reader controls the sample behind a ratio, so the screen must say which basis and how many deals.
**Generic vs specific (#skill):** generic: let small-sample metrics use a longer lookback, and label it. Specific: sales ratios.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decisions: deal size, and how targets are kept
**Type:** decision
**What happened:** Median deal size approved. A CRM target is the default; a changed target is remembered until changed again; production editing is limited to people with permission, and others can try values without saving them.
**Why it matters:** Needs a permission model at Stage 10 and a clear split between trying and saving.
**Generic vs specific (#skill):** generic: separate what-if from saved settings. Specific: sales targets.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: PGlite for the static demo
**Type:** decision
**What happened:** The owner asked for a light database so targets can be edited in the static demo, then why not the project's Postgres. Approved PGlite (Postgres in the browser), while saying the agent's explanation had not made sense.
**Why it matters:** The short version that should have come first: a published page cannot reach a database on the owner's computer, so the demo carries a small one of its own.
**Generic vs specific (#skill):** generic: lead with one plain sentence of reason, not a comparison table. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner approval of the screens
**Type:** decision
**What happened:** Approved: three "needs attention" lists, a per-rep share of clean open deals, target changes carrying into later quarters, the forecast shown with its record of running high, and page-check updates that remove no current check.
**Why it matters:** Screen building can start.
**Generic vs specific (#skill):** generic: end a long design discussion with a short yes-or-no list. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Overview on the live preview, with the new filters
**Type:** milestone
**What happened:** The Overview page, the period control (dates, week, month, quarter, year), per-chart filters and the basis switch are live on :5174. Target settings now carry into later quarters. The scorecard query first took 2.04 s (limit 2 s): the database's row estimates for generated date lists triggered just-in-time compilation; storing the date lists as tables brought it to under 0.5 s. A first screenshot showed the target line and the weighted-pipeline bars in nearly the same orange; the line is now white. Not yet done: Team, the other pages' changes, the static demo and the page checks.
**Why it matters:** The filter pattern is in place before it is repeated across the other pages.
**Generic vs specific (#skill):** generic: build one page end to end on the new filter model before converting the rest; look at it before calling it done. Specific: PGlite and pipeline pages still to come.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: gauges on the target cards
**Type:** decision
**What happened:** The owner wanted more than one big number on the target cards and pointed to shadcn.io. The agent found the stats cards there are paid, proposed a bullet bar, ring or gauge, and recommended the bar. The owner chose the gauge, which the project already had installed. Three bugs showed up only in screenshots: all three centre labels stacked on one card (the kit leaves the gauge's host unpositioned), figures overlapping the title when no gauge was drawn, and a missing target reading as "$0 left to win" because Postgres `greatest()` skips nulls.
**Why it matters:** Typecheck and 90 tests passed through all three.
**Generic vs specific (#skill):** generic: screenshot each state (no data, filtered, met) of a new component; check null handling in `greatest`/`least`. Specific: shadcn.io gauge.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner pushback: written findings don't scale
**Type:** decision
**What happened:** The owner rejected sentence-style findings on the cards ("past forecasts ran high..."): they read as written by someone who already knew the results, and keeping them right on real data would be complex. Wants figures as the headline with a gauge, and a solid or linear gauge. The agent put three styles side by side on a temporary preview page (/gauges). The choice, and whether findings go from every chart, are open.
**Options considered / pushback:** The findings are computed from the data, but each sentence template only fits the cases its author foresaw.
**Why it matters:** This reverses the owner's 2026-11-25 rule (name, finding, note), which the earlier pages follow.
**Generic vs specific (#skill):** generic: a dashboard meant for unknown data should lead with labelled figures; narrative is for a report. Specific: none.
**Tags:** #skill

## 2026-11-27 · Stage 7B · Owner decision: linear gauge on the target cards
**Type:** decision
**What happened:** From the three styles shown, the owner sent a screenshot of shadcn.io's own linear gauge example. The target cards now follow it: title and measure, figure over a notched bar, goal and period in a footer. The sentence findings on those cards are gone; the forecast's record shows as a labelled range.
**Why it matters:** A reference screenshot settled in one step what descriptions had not.
**Generic vs specific (#skill):** generic: ask for, or work from, a visual reference; use fixed forms with figures slotted in. Specific: shadcn.io linear gauge.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Owner: mark the target on the bar
**Type:** decision
**What happened:** The owner wants the target on the bar: at its end while short of it, inside it once passed, with the excess in a second colour and the target amount written. The installed gauge colours a straight bar one way only, so the bar is now the project's own component, with its rounding rules tested (never full short of the target, never level just past it). The first excess colour came out blue: the "positive" chart token is the blue end of the diverging scale; the status green is used.
**Options considered / pushback:** The kit's gauge with a gradient; a second overlaid gauge.
**Why it matters:** The coverage card now reads the same way as the other two, and its arbitrary 4x full scale is gone.
**Generic vs specific (#skill):** generic: check what a colour token's name resolves to before relying on it. Specific: target cards.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Owner: a progress bar only where something is progressing
**Type:** decision
**What happened:** The owner kept the bar for won against target and rejected it for forecast and coverage: a gauge implies something loading towards a target, a forecast is not happening yet, and the coverage bar could not be understood at a glance. "If the chart is not helping us do that, it's not the right chart." Five alternatives were put on a temporary page (/charts); the choice is open.
**Why it matters:** One card style across three different questions misled on two of them. The agent had extended the bar to all three without asking what each one answers.
**Generic vs specific (#skill):** generic: choose a chart by the question it answers (progress, comparison, ratio), not for a matching row of cards. Specific: forecast and coverage.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Owner: the percentage belongs where the bar stops
**Type:** decision
**What happened:** On the won card the share of target moved under the end of the filled bar, so the footer carries one fact less: only what is left to go, or how far over. When the percentage and the target label would collide, the target drops a line.
**Why it matters:** Each number sits next to the thing it describes.
**Generic vs specific (#skill):** generic: label a mark where it is drawn instead of repeating it in text. Specific: won card.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Overview expanded to four sections; forecast categories don't exist
**Type:** milestone
**What happened:** On the owner's written brief the Overview gained cumulative actual, forecast and target, a forecast composition bar and a pipeline health section. The brief asked for Commit and Best Case; the CRM data has no forecast category, so none was inferred from stages: the open part is split by stage and the card says why. New reconciliation check: trend, composition, coverage and stage chart agree with the headline in seven filter cases. Also fixed on the way: page overflow on phones (the navigation), a filter bar that covered most of a phone screen, and overlapping stage names.
**Why it matters:** A chart asked for by name can need data that doesn't exist; saying so beats a plausible guess.
**Generic vs specific (#skill):** generic: check a brief's categories against source columns before building; reconcile every new chart with the headline it breaks down. Specific: HubSpot forecast categories.
**Tags:** #skill

## 2026-11-29 · Stage 7B · An older test has been failing since the period filter change
**Type:** surprise
**What happened:** `test_periods_match_the_front_end` reads the period presets from the filter file; they moved to `lib/period.ts` on 2026-11-27. The commits after that ran web tests and golden checks but not the Python tests, so it went unnoticed. Not edited: it needs the owner's approval (rule 1a), together with updating the snapshot exporter for the new periods.
**Why it matters:** Run the whole test set before a commit, not only the part that was touched.
**Generic vs specific (#skill):** generic: a cross-language test breaks from either side. Specific: snapshot presets.
**Tags:** #skill

## 2026-11-29 · Stage 7B · A numbers audit, and the error it found
**Type:** surprise
**What happened:** The owner asked for an audit that always runs. The golden checks covered 28 metrics; most figures on the new screens had no independent check. `scripts/audit.py` recalculates them from the generator's data without SQL, over 9 periods and 7 filters. Its first run: 30,334 figures, 189 disagreeing, all the rep scorecard's sales cycle (median over won and lost deals; the definition says won) and the velocity built on it. The card is not yet on any screen. After the fix, after adding the older pipeline queries and the remaining Overview figures, every recalculated figure agrees: 60,647 at full scale, 45,583 at scale 0.1. 27 queries (revenue, risk, account and lead funnel) still have no recalculation.
**Why it matters:** 28/28 golden had passed throughout: a check only covers what it looks at. The error came from a definition written a second time in a query.
**Generic vs specific (#skill):** generic: audit what the screen receives against an independent recalculation, and print what is not covered. Specific: sales cycle.
**Tags:** #skill

## 2026-11-29 · Stage 7B · The accuracy test covers every query
**Type:** milestone
**What happened:** The owner named it the accuracy test and asked for everything left uncovered. Revenue, payments, leads, health, retention and Account 360 are now recalculated from the generator's data without SQL: no query is left unchecked; 88,036 figures agree at full scale and 63,097 at scale 0.1, in under 40 s. A deliberately broken threshold produced 106 disagreements. Every disagreement met while building these parts was in the test itself (cents rounded too early, take rate measured by days, fractions of a second), fixed by matching the written rule, not by loosening a tolerance. Two definition questions surfaced: 276 of 2,033 revenue "moves" in the last 12 months are changes under one cent, and revenue figures use whole months whatever days are picked. Not covered: browser formatting, page-derived percentages, every column of every query, and a metric layer that enforces definitions (not built; the owner asked for it through dbt).
**Options considered / pushback:** An independent recalculation proves agreement; it does not by itself give each metric one definition.
**Why it matters:** Coverage went from 28 metrics at one period to every query across periods and filters.
**Generic vs specific (#skill):** generic: prove a new check can fail; treat each mismatch as unknown until traced to the test or the product. Specific: payments revenue rules.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Owner approvals; the old test fixed; semantic layer handed off
**Type:** decision
**What happened:** The owner approved updating the failing snapshot test and building a dbt semantic layer. The test now matches the front end's new files exactly; the demo export gained the current and last quarter and October, so the Overview works in the static demo and joined the browser and accessibility checks. The semantic layer starts in a new session from a written plan, because this one had grown very long.
**Why it matters:** The whole accuracy test passes again, so the work could be committed.
**Generic vs specific (#skill):** generic: hand over large new work with a plan that names the safety net and the open decisions. Specific: MetricFlow.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Semantic layer spike: it works, but a monthly source can't answer day ranges
**Type:** surprise
**What happened:** Step 1 of the semantic layer plan. `dbt-metricflow` 0.16.0 installs beside the pinned dbt Core 1.12.7 without moving any existing package (Core already depends on the same `metricflow` 0.214.0). One metric, `won_usd`, on `fct_sales_forecast_month`, gives 2,198,900 for the golden quarter, equal to the answer key; quarters and the segment split match direct SQL. The catch: asked for 15 to 20 September 2026, it returned 740,800, the whole month, while the deal-level mart gives 261,700 for those days. No warning. The Overview card filters by day.
**Why it matters:** A semantic model has to sit at the finest grain the screen filters by, or the comparison is silently about a different period.
**Generic vs specific (#skill):** generic: test a metric layer with a range smaller than its source grain. Specific: monthly sales mart.
**Tags:** #skill

## 2026-11-29 · Stage 7B · Dictionary and semantic layer: checked equal; Won moved to the deal mart
**Type:** decision
**What happened:** The owner took the recommendation to build `won_usd` on `fct_deal_forecast` and delegated step 2. `won_usd` now agrees with the deal source data for 20 of 20 combinations of day ranges and filters, including the ranges the monthly mart got wrong. `metrics.yml` and the dbt metrics stay hand-written with a check that names, labels and definitions are equal; D7 amended. The check is not built yet.
**Options considered / pushback:** Generating either file from the other was rejected: each holds things the other has no natural place for.
**Why it matters:** The dictionary stays readable, and a changed definition can't pass in one place only.
**Generic vs specific (#skill):** generic: when two files share a few fields, check equality before writing a generator. Specific: MetricFlow YAML, golden queries.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Owner approvals: one-cent moves, whole-month labels, labelled figures
**Type:** decision
**What happened:** The owner approved every recommendation. A revenue move now counts toward the account count only from one cent: 276 of 2,213 moves in the last 12 months fell out (1,937 left); their amounts stay in the totals, so the bridge still adds up. The accuracy rule was changed first and failed with 48 disagreeing counts, then the model was changed and all 88,036 figures agreed. Revenue and take rate figures now say "whole months", with a browser check. Sentence findings are to be replaced with labelled figures when the remaining pages are reworked. The handoff plan's "2,033" total did not match the table (2,213).
**Why it matters:** A count that includes changes of a fraction of a cent reports activity that isn't there.
**Generic vs specific (#skill):** generic: set a materiality floor for counts, keep the money in the totals. Specific: revenue bridge.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Overview metrics in dbt, the equality check, and two silent dbt behaviours
**Type:** surprise
**What happened:** Step 3: seven dictionary metrics shown on the Overview are in dbt (won, weighted pipeline, forecast, attainment, coverage, win rate, sales cycle), plus three supporting metrics, and `make semantic-check` (in `make accuracy`) holds names, labels and definitions equal to `metrics.yml`. A one-off comparison with the dashboard server and the answer key first found empty results where the card shows 0: dbt 1.12.7 accepts `fill_nulls_with` in the new metric spec and drops it. Fixed with `coalesce` in derived metrics. Editing a derived metric then broke `dbt parse` ("two metrics with the name"): partial parsing, now switched off in `dbt_project.yml`. Last, 133 of 135 comparisons agree; the other two differ in the sixth decimal because the card rounds a part-month target to cents before dividing.
**Why it matters:** An accepted setting that does nothing is only found by comparing results.
**Generic vs specific (#skill):** generic: compare a metric layer on empty and part periods, not only the headline period; read the generated SQL when a setting seems ignored. Specific: MetricFlow on dbt 1.12.7.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Owner decisions: unrounded targets; what take rate's volume covers
**Type:** decision
**What happened:** The owner approved both recommendations. Attainment, coverage and the reps-behind list now divide by the unrounded target and round money to cents only for display (nine places inside the query remove division noise, so a whole quarter's target stays exact). The accuracy rule changed first and failed on one rep's part-week attainment (2 cases), then passed with the queries changed. Payment volume stays by day; the take rate note now says its volume is over whole months.
**Why it matters:** The dashboard and the dbt metrics now agree on part periods without loosening a tolerance.
**Generic vs specific (#skill):** generic: round at the edge of the output, never before arithmetic. Specific: daily target spread.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Semantic layer step 4: shared calculations written once
**Type:** milestone
**What happened:** Row rules became mart columns (`win_value`, `won_amount_usd`, `won_cycle_days`, `due_usd`, `converted_value`). Ratios on filtered totals became database functions in `analytics` (attainment, left to win, coverage, sales velocity, failure rate, dispute rate, basis window), because a dashboard filters first and divides after, so a table can't hold them. A new unit test fails if a query or mart writes one of these rules by hand (11 rules failed before the move); a dbt test checks the functions' edge cases. 1,652 card responses (65 cards, periods and filters) were captured before and compared after: the only differences are float noise in the revenue bridge. Dead ends: the function hook first failed (`create schema if not exists` needs database rights the transformer doesn't have); the first rule list missed a won-amount sum written another way in deal outcomes.
**Options considered / pushback:** dbt macros were not used: dashboard queries are plain SQL files, outside dbt. Not moved: single-use ratios (NRR, GRR, take rate, churn), the share of all created deals that were won (a different measure from win rate), and the answer-key golden queries, which stay separate on purpose.
**Why it matters:** A changed rule now changes everywhere at once; the independent recalculation still checks it from outside.
**Generic vs specific (#skill):** generic: row rules as columns, post-filter ratios as database functions, a source scan to keep it so, and a full before/after response capture for a refactor. Specific: the rules listed.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Semantic layer step 5: the accuracy test asks dbt too
**Type:** milestone
**What happened:** `make accuracy` now also compares the dashboard with every dbt metric over the same 9 periods and 7 filters: 4,877 figures across 10 cards and all 10 metrics agree, in about a minute. A defined metric that is never compared fails the run. It lists what has no comparison: 178 card figures on 56 cards (a figure is a card column); those rest on the independent recalculation. The first run showed 23 disagreements, all in the test: grouping by month widens a part month to the whole month, the same behaviour found in step 1, so each month is now asked for over its own days. Changing the sales cycle from median to average on purpose produced 506 disagreements. Not asked of the layer: targets under a segment or lead source filter (targets are per rep) and velocity grouped by rep, team or industry.
**Why it matters:** Two independent routes now back the headline sales figures, and the gap that only one route covers is printed every run.
**Generic vs specific (#skill):** generic: require every defined metric to be compared, print what isn't, and break a definition on purpose to prove the check. Specific: MetricFlow's time grain widening.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Semantic layer step 6: in gate 6 and CI; the plan is complete
**Type:** milestone
**What happened:** Gate 6 and CI now run the dictionary check and the semantic layer comparison. Rehearsed locally: CI's database steps on a brand-new database at scale 0.1 (63,097 recalculated figures and 4,676 semantic comparisons agree), then its other jobs, and Lighthouse scored 100 on all five pages. `make gate-7` then passed on the main database at full scale in under five minutes. One false start in the rehearsal: the shell passed each make command as a single word, so nothing ran until fixed. CI itself has not run: the branch is not pushed.
**Why it matters:** The new checks now block a change that breaks them, not only warn whoever remembers to run them.
**Generic vs specific (#skill):** generic: rehearse CI on a fresh database at CI's data size before pushing. Specific: none.
**Tags:** #skill

## 2026-11-30 · Stage 7B · The Team page
**Type:** milestone
**What happened:** Team is built: rep scorecard by team, target setting (baseline by growth or amount, per-rep adjustments, removal of a quarter's changes; local only, read-only in the demo), and open pipeline by rep and sales velocity moved from Pipeline, each chart with its own filter and labelled figures. Saving was exercised in a real browser against the live server and left no edits behind. Velocity now follows the last-N-days basis like the scorecard beside it: on the current quarter it had read $288 a day against $36,000 on 90 days. The owner approved the one-line test change that needed. dbt gained pipeline created. Audit: 107,116 recalculated figures and 5,963 semantic comparisons agree.
**Why it matters:** Two figures with one name on one page must rest on the same days.
**Generic vs specific (#skill):** generic: when charts move onto one page, check their bases agree. Specific: sales velocity.
**Tags:** #skill

## 2026-11-30 · Stage 7B · The Pipeline page
**Type:** milestone
**What happened:** Pipeline gained movement, slippage by quarter and open pipeline by close month; "Deal outcomes" and "Win rate by lead source" became Source performance (group-by and focus kept, win rate on deals closed in the period added to each group); the win rate and sales cycle figures went; every chart has its own filter and labelled figures. dbt gained lead conversion, slippage and pipeline movement, and a stage column for open pipeline. Audit: 107,210 recalculated figures and 10,413 semantic comparisons agree. Source performance mixes two bases on purpose, and says so: outcomes are of deals created in the period, the win rate of deals closed in it.
**Why it matters:** Merging two charts put two different "share won" figures side by side; naming the basis on each keeps them honest.
**Generic vs specific (#skill):** generic: when merging charts, label each figure with its population. Specific: source performance.
**Tags:** #skill

## 2026-11-30 · Stage 7B · The Account health page
**Type:** milestone
**What happened:** Accounts to act on and revenue concentration come first, health next, payments last; findings became labelled figures and each chart has its own filter. dbt gained failure rate, dispute and return rate (with their four counts) and revenue at risk, joined to accounts for segment and owner. Audit: 107,210 recalculated figures and 26,530 semantic comparisons agree. Top-10 concentration has no dbt metric: ranking accounts before summing is not something one MetricFlow query expresses. One audit run failed because targets were being edited in the live dashboard while it ran; the edits were left alone and the run repeated.
**Why it matters:** An accuracy test against a database someone is editing compares two moments; run it on steady data.
**Generic vs specific (#skill):** generic: a failure that moves between runs may be concurrent writes; check before debugging. Specific: target edits.
**Tags:** #skill

## 2026-11-30 · Stage 7B · The Revenue & retention page
**Type:** milestone
**What happened:** Findings became labelled figures, each chart has its own filter, and the monthly chart notes that the latest month reads low because its true-up is billed the month after. dbt gained net revenue, payment volume, take rate, platform MRR, activation days and first-year revenue by lead source. Audit: 28,178 semantic comparisons across 27 metrics and 35 cards, all agreeing. Net and gross revenue retention and the two logo churn rates have no dbt metric: they compare a cohort with itself a year earlier.
**Why it matters:** Revenue figures now rest on two routes as the sales figures do.
**Generic vs specific (#skill):** generic: say which dictionary metrics the semantic layer does not express. Specific: retention.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Account 360; the written findings are gone from every page
**Type:** milestone
**What happened:** Account 360 shows labelled figures and gives its revenue, volume and health charts their own period. The period totals moved from the browser into the two queries, checked by the recalculation (which failed first) and by the semantic layer for the largest and at-risk accounts. With this the sentence-building modules for Pipeline, Revenue, Risk and Account 360 are deleted, their fairness rules now tested on the figures. Audit: 107,245 recalculated figures and 28,258 semantic comparisons agree.
**Why it matters:** A figure summed in the browser is a metric no check sees.
**Generic vs specific (#skill):** generic: when replacing prose with figures, move any arithmetic the prose did into the query. Specific: account totals.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Dashboard complete, ready for the owner's review
**Type:** milestone
**What happened:** All pages in the approved layout are built. `make gate-7` passed on a fresh database at full scale (107,245 recalculated figures, 28,330 semantic comparisons), and the CI database and browser steps at scale 0.1 (74,804 and 20,666), with Lighthouse 100 on six pages. A phone-width check, added last, found Account 360 33 pixels too wide; fixed. Seen but not fixed: at phone width the Sankey labels and some chart axes crowd each other. Not done: design sign-off, push and CI, `gate-7b`, target editing in the static demo.
**Why it matters:** The review can be about design and meaning; the arithmetic has two independent routes behind it.
**Generic vs specific (#skill):** generic: add a viewport check before review. Specific: the Sankey on phones.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Owner: filters felt overwhelming; cards open into a focus window
**Type:** pushback
**What happened:** The owner asked for simpler filters and no filter buttons on the cards: clicking a card enlarges it, filtering and data live there, and closing puts everything back. Chosen: one period list in the page bar, the other choices behind "Filters". Cards open on a click that has no other job, so account links, target inputs and bar clicks keep working; a bar clicked inside the window filters that card only. The focus filter is held in memory instead of the URL, which removed the per-chart URL code.
**Options considered / pushback:** Period only on the page; or one extra dimension per page. A click anywhere on a chart, bars included, was rejected: it would have taken away filtering the page by clicking.
**Why it matters:** Controls that appear when a reader asks for them keep a demo readable. This reverses the 2026-11-27 per-chart filter design.
**Generic vs specific (#skill):** generic: put exploration controls in a focused view, and make its state disposable. Specific: none.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Owner: pipeline first; Overview becomes Forecast
**Type:** decision
**What happened:** The owner reordered the pages (pipeline and funnel, forecast, revenue and retention, team, account risk, Account 360), correcting a first version in the same message that had account risk before team; the order was confirmed back before building. Overview is renamed Forecast, its first section "Forecast summary", and old links redirect.
**Why it matters:** A demo opens on the story its owner leads with.
**Generic vs specific (#skill):** generic: read a spoken list back before acting on it. Specific: page names.
**Tags:** #skill

## 2026-11-30 · Stage 7B · Owner: the funnel's loss cards need a title
**Type:** pushback
**What happened:** First of the page-by-page improvements. The owner could not tell that the small cards under the sales funnel show leakage. They now sit under a title, "Drop-off by stage", saying that they are leads with no deal and deals lost at each stage, and that still-open value is not lost; the sixth card, which is not a loss, is headed "Won" apart from them.
**Why it matters:** Figures that need their meaning guessed are not read.
**Generic vs specific (#skill):** generic: title any row of derived cards, and separate the one that measures something else. Specific: funnel.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: see who is behind each funnel step
**Type:** milestone
**What happened:** The owner asked to click a funnel stage or a drop-off card and see the records: company, owner, deal size and the date it entered the stage, newest first, searchable, sortable and downloadable. A card opens on who dropped off; a funnel stage on everyone who reached it. New query `funnel_deals`, recalculated from the generator's data (107,317 figures agree). The recalculation caught that the server returns at most 2,000 rows and silently drops the rest: "All time" listed 2,000 of 3,912 leads. This list now carries up to 20,000 and is refused beyond that. Other queries still cut at 2,000 as before; their existing test expects it. There is no deal name in the data, so search covers company and owner.
**Why it matters:** A list that stops early without saying so reads as complete.
**Generic vs specific (#skill):** generic: when a summary query becomes a record list, check the row cap and recalculate the longest period. Specific: 2,000-row server limit.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: clicks were confusing; one rule for charts
**Type:** pushback
**What happened:** The owner asked for an audit of filters and interactions on Pipeline. On Source performance similar clicks did four different things: filtered the whole page, zoomed the card, highlighted a group, or did nothing visible. New rule, on every page: a click inside a chart explores that chart; only the expand button zooms; the page is filtered from the top bar only. On Source performance a source, an outcome or a band can be isolated, with the others faded, so the sources of the won deals show at a glance, and "See deals" lists them (new query, 107,389 figures recalculated and agreeing). "Where deals come from" moved straight after the funnel.
**Options considered / pushback:** Keeping click-to-filter-the-page with an undo; keeping click-to-zoom with a hover hint.
**Why it matters:** This reverses yesterday's click-to-open choice and the earlier click-to-filter behaviour: surprise cost more than the shortcut saved.
**Generic vs specific (#skill):** generic: give each click one meaning; make zoom and page filtering explicit controls. Specific: the source flow.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: the deals to act on belong with the risks
**Type:** decision
**What happened:** The owner saw "Deals to act on" at the foot of Forecast, thought it belonged on the risk page, and noticed something similar there. Measured before proposing: the 13 past-due deals, the 21 with a close date moved twice or more and the 8 at-risk customers share nothing, so nothing was a duplicate; they differ as money hoped for and money already earned. The risk page, now "Account & deal risk", opens with one list switching between customers and deals, the deals carrying their reason. Dropped from the screens: top deals closing and reps forecast below target (Team shows it). Moved-date deals are those due in the quarter the period ends in. An existing browser check stopped a download button from appearing on the closed card.
**Why it matters:** Two lists that look alike were two subjects; counting the overlap settled it.
**Generic vs specific (#skill):** generic: before merging similar-looking blocks, count what they share. Specific: deals and accounts at risk.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: see the accounts behind each health status
**Type:** milestone
**What happened:** On the risk page, a part of the health bar or its Healthy, Watch or At risk card now opens the accounts in that status: company, owner, segment, health score, failure rate, volume against its three-month average and the month's revenue, with search, sorting and download, switching between statuses. A small share keeps a minimum width so it can be clicked. New query recalculated from the generator's data (119,937 figures agree).
**Why it matters:** A status count is only useful if it leads to the names to call.
**Generic vs specific (#skill):** generic: every status count should open its records, in the same list as elsewhere. Specific: account health.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: two figures called "open pipeline" must agree
**Type:** decision
**What happened:** At All time the owner saw $14,254,900 of open pipeline (141 deals) on Pipeline & funnel and $13,352,200 (128 deals) on Forecast. Both sums were right: Forecast left out 13 deals worth $902,700 whose close date had passed, and said so only in small print. Owner: there needs to be homogeneity. Rule now: "open pipeline" is every open deal on both pages. Forecast shows the total as on time plus past close date, with the late part as its own red bar; the Pipeline figure states how much of it is late. Forecast and coverage still count on-time deals only, as defined, and now say "on-time open pipeline". In the semantic layer the old open_pipeline_usd is relabelled "On-time open pipeline" and two metrics are added (past close date, and the total); both pages are compared with them and recalculated from the generator's data, and a browser check fails if the two pages differ at All time. For a shorter period they can differ, because Forecast counts deals with a close date in the period.
**Options considered / pushback:** Counting late deals everywhere, coverage included: advised against, as coverage would rise on deals that had already missed their date and the metric definition would change.
**Why it matters:** One name for two sums reads as an error, however right each is. The audit compared each page with its own definition and could not see that the two shared a label.
**Generic vs specific (#skill):** generic: reconcile figures that share a name across pages, not only each figure with its source. Specific: past-due pipeline.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: a reader must see how the forecast was arrived at
**Type:** decision
**What happened:** On "What makes up the forecast" the owner could not tell the parts apart (four shades of green) and asked how Negotiation came to $1.9M: the deals behind it and the weighting, so that nobody doubts it. Each part now has its own colour, the same on the Pipeline page (blue stays Closed won, so Discovery is no longer blue). The five summary boxes became the calculation: deals, deal value, chance of winning with the deals it is measured on (Negotiation 141 won of 219), and the amount counted, with notes on the rule and on what is not counted. A part, in the bar or the table, lists its deals under the sum ($2,930,400 × 64.4% = $1,886,696), searchable, sortable and downloadable. The chance of winning is now a mart column; the new list and columns are recalculated from the generator's data and compared with the semantic layer. Stage probability still has no dbt metric, so it is checked by recalculation and golden numbers only.
**Options considered / pushback:** Distinct colours alone, with the working kept in a tooltip: rejected, as a reader should not have to hover to trust a figure.
**Why it matters:** A weighted figure with no visible working asks to be taken on faith. Showing it also shows its limits: one rate per stage for the whole company.
**Generic vs specific (#skill):** generic: for any weighted figure, show base × rate = result, the sample behind the rate, and the records that add up to it. Specific: stage-weighted forecast.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: weighted forecast, its win rates and its record
**Type:** decision
**What happened:** The owner asked whether the term is "weighted forecast", how the chance of winning is worked out, and listed four formulas (stage win probability, sales velocity, coverage needed, forecast accuracy) to check against the dashboard. Two were calculated and shown, one calculated but not shown, one missing. Approved: the total is now "Weighted forecast" everywhere; the composition card shows step 1 (each stage's deals won over deals closed, with won and lost listed deal by deal) before step 2 (value times chance); coverage shows the multiple needed (3.0x against 2.9x for Q4 2026); a new card gives forecast accuracy by completed quarter; velocity says it uses the median cycle and is now in the semantic layer. The rate and its deals now come from one model, so the list cannot drift from the rate. All new figures are recalculated from the generator's data; browser tests 32 pass.
**What it showed:** In all seven completed quarters actual won came in 11% to 66% below the weighted forecast made at the quarter's start; accuracy ran from -90% to 88%. The cause has not been investigated.
**Correction:** The assistant first said sales velocity was missing from the metric dictionary. It was there, with the median; only the semantic layer lacked it.
**Why it matters:** Showing the working invited the obvious next question, whether the forecast is any good, and the answer belongs beside it.
**Generic vs specific (#skill):** generic: publish a forecast with its track record and the sample behind each rate. Specific: stage-weighted forecast.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: a forecast built for accuracy, with its formula shown
**Type:** decision
**What happened:** After reading a RevOps article on forecasting, the owner asked for a strategy focused on accuracy, then: "implement the fairer forecast", with the formula shown so anyone can see how each number is reached. The diagnosis: the weighted forecast's chance of winning is whether a deal is ever won, but it forecasts one quarter. Measured on deals open at a quarter's start, Discovery deals were won within the quarter 9% of the time against the 36% used. The new quarter-end forecast = won so far + each open deal due by quarter end times its stage's chance of winning by quarter end + expected new business (the average won, in the 4 quarters before, from deals not yet in the forecast at the same point). Rates are measured the same number of days into each earlier quarter as today is into this one (31). A new card shows the formula with today's figures, step 1 (each rate with its deals, and the ever-won rate beside it) and step 2 (each part, listable). The accuracy card shows both methods side by side, marked ran high or ran low. Q4 2026: $3.28M quarter-end against $3.99M weighted.
**What it showed:** Backtested at each quarter's start, using only earlier quarters: average accuracy 68% against 22% over the 6 quarters with an earlier quarter to learn from, closer in 5 of 6. The weighted forecast ran high in all 7 quarters; the quarter-end forecast ran high in 5 of 6 and low in 1. It still misses badly in Q4 2025 (9%), when wins collapsed.
**Checks:** a new dictionary metric with an answer key value from the generator (matches the marts to the cent), recalculation of every new figure and deal list (146,589 figures agree), and the semantic layer (two new metrics).
**Options considered / pushback:** Replacing the weighted forecast outright: rejected for now, as a method should earn the headline by its track record, and the summary tile still shows the weighted forecast pending the owner's call. Flooring accuracy at 0% as the article does: rejected, as -90% says more than 0%. Scenarios and concentration (plan item 4) are not built yet.
**Why it matters:** The track record question, asked last time, now has a measured answer and a better method beside the old one.
**Generic vs specific (#skill):** generic: a forecast for a period must use a rate of closing within the period, measured at the same point in past periods, plus a term for what is not in the pipeline yet; choose by out-of-sample backtest. Specific: CRM stage history, quarters.
**Tags:** #skill

## 2026-12-01 · Stage 7B · Owner: the funnel ends when the customer transacts
**Type:** decision
**What happened:** The owner wanted the funnel to end where the business is actually using the product: after Won, the account transacting. A won deal now counts as transacting once its account makes a succeeded payment on or after the day it was won (the dashboard's existing activation idea, applied per deal so deals won from existing customers count too). The funnel gains a Transacting step and a "won, not yet transacting" drop-off card; every step's tooltip gives its median time (lead to deal, each completed stay in a stage, won to first payment), measured on the same leads the funnel follows. Source performance splits Won into Transacting and Not yet transacting, each source keeping its own band, with lists for both. All time: 373 leads won, 325 transacting (87%), median 27 days from win to first payment; 48 deals worth $4M won but not yet paying. On phones the seven-step funnel scrolls sideways rather than squeezing.
**Checks:** the new figures are recalculated from the generator's own payments (billing that can't be tied to the CRM account left out, as the warehouse must): 152,797 figures agree.
**Options considered / pushback:** A threshold (several payments, or a volume) instead of the first payment: not chosen, to match the existing activation metric; offered to the owner. Flagging the median days only from the existing "Median days in stage" chart: rejected, as that chart counts stage entries in the period, not the funnel's leads, so its figures would not match the funnel.
**Generic vs specific (#skill):** generic: end a sales funnel at first value delivered, not at the signature, and give each step its time on the same cohort. Specific: CRM accounts tied to a payments ledger.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: open a cohort into its accounts
**Type:** decision
**What happened:** The owner wanted to press into the cohort retention grid and see the accounts behind it, with whether each was active, its last active date "at the time of that cohort", and an All / Active / Not active filter. The assistant proposed the layout and the owner approved it. Choosing a square now lists the cohort's accounts as they stood in that month since go-live: status then (active, quiet with no payment that month, contract ended, or no payment yet; the same rule the grid counts), last payment by the month's end, revenue that month against month 1, months active so far, and status now. The heading is the square's working (31 of 35 accounts active = 89% logo retention, with the NRR sum), and the filter counts match the square. Choosing a quarter's name lists every account with a strip of its months since go-live, filled when active, filtered by status now. The statuses, last payment and running count are mart columns; the list is recalculated row by row from the generator's payments.
**Options considered / pushback:** Status as of today only: rejected, as the owner asked for the status at the time, and the two side by side show accounts that went quiet and came back.
**Generic vs specific (#skill):** generic: every cell of an aggregate grid should open into its records as they stood at that cell's moment, headed by the cell's own sum. Specific: go-live cohorts and monthly activity.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: a simpler Team page built around the reps
**Type:** decision
**What happened:** The owner reworked the Team page. The rep scorecard loses its team headings (team is now a column), gains initials avatars in a colour fixed per rep, larger type, and scrolls inside its card with the header and names held. A rep's name opens a window over the page with everything they own: their accounts (customer or prospect, live date, status now, net revenue over 12 months, open deals, wins), their deals and their leads, each searchable and downloadable. "Set targets" is gone: the owner judged it unnecessary complexity, so targets remain the generated values. Sales velocity moved to Pipeline & funnel, between pipeline created by month and time in stage. The rep account list is a new query, recalculated for every rep from the generator; deals and leads reuse lists already checked.
**Left in place:** the server's target query and save endpoint, and the two target edits made earlier on the local dashboard, which still count in target figures. Both are for the owner to decide.
**Generic vs specific (#skill):** generic: a person in a table should open into what they own, on the same page; editing tools that the audience doesn't need are cost, not value. Specific: CRM ownership.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: targets are fixed
**Type:** decision
**What happened:** After the Set targets card came off the Team page, the owner decided to remove target editing entirely: targets are the CRM's seeded targets, nothing more. Everything built for editing came down: the edit layer in the target mart, the app schema and its table (with the two edits made earlier), the target_writer role, the server's save routes, the query behind the old card, and the checks that tested editing. The dashboard server is now read-only, which also removes the one write path that would have needed a login before going live.
**Why it matters:** A demo dashboard doesn't need to own its targets; editing added a role, a schema, a write route and 28 tests to keep safe.
**Generic vs specific (#skill):** generic: remove a feature end to end (data, permissions, server, checks), not just its button, or the leftovers keep costing. Specific: sales targets.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: every table sorts; "All" stands apart
**Type:** decision
**What happened:** The owner asked that every table sort by any column, as the record lists already did, and that a row standing for everyone ("All") get proper visual hierarchy rather than sitting in the table. One shared sortable heading now serves the rep scorecard, sales velocity, forecast accuracy, the quarter-end and weighted forecast step tables and the corridor-by-rail matrix; the data tables in focus windows sort too. Rows keep their designed order until a column is chosen; totals stay at the foot. On sales velocity the whole business is now its own formula above the table (open deals x average won deal x win rate / cycle = won per day), and the table lists only the groups.
**Generic vs specific (#skill):** generic: a total is a different kind of thing from its parts; give it its own place above them, never a row among them. Specific: sales velocity.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: filters take several values
**Type:** decision
**What happened:** The owner wanted segment, lead source, rep and corridor to take several values, with All behaving as expected: picking a value leaves All, picking All clears the rest. Each filter is now a checklist with All at the top; ticking every value, or unticking the last, returns to All. The choice travels as one comma list in the URL and to the server, which checks each value against the contract; all 177 filter clauses in the card queries read the list. The chips name what is chosen ("Segment: SMB, Enterprise"). The static demo keeps one value at a time, as the plan says it holds presets only.
**Surprise:** The first live try returned zero: the server was still running its old copy of the queries until the registry was regenerated. A sum check (SMB + Enterprise = both) caught it at once.
**Checks:** the recalculation and the semantic-layer comparison now include two segments, two lead sources, two reps and two corridors.
**Generic vs specific (#skill):** generic: test a multi-value filter by additivity (parts sum to the union) before trusting it. Specific: comma lists through a bound text parameter.
**Tags:** #skill

## 2026-12-02 · Stage 7B · Owner: dark only, no synthetic-data tag
**Type:** decision
**What happened:** The owner set the dashboard to dark mode only and removed the "Synthetic data" tag from the header as not needed. The theme switch and the remembered choice are gone; the page is dark from its first byte (the HTML says so, so there is no light flash), whatever the viewer's system setting. The light palette stays defined in the design tokens, unused. A SendFast logo is to come from the owner.
**Tags:** decision

## 2026-12-02 · Stage 7B · Owner: the SendFast logo
**Type:** decision
**What happened:** The owner supplied the SendFast wordmark (light text with three orange chevrons, on transparency) to replace the "SendFast" text in the header. It sits at 24px high, links to the first page and reads "SendFast" to screen readers. The file came from the owner's Downloads (sendfast-logo-light-text.png); the dark-text version wasn't needed, as the dashboard is dark only. The tab icon is the logo's three chevrons cut from the same file onto a square (the full wordmark is too wide to read at 16 to 32 pixels), with an Apple touch icon for home screens.
**Tags:** decision

## 2026-12-02 · Stage 7B · CI failed the 2-second query limit; the cause was JIT
**Type:** surprise
**What happened:** The pull request's `dashboard` job failed: the rep scorecard took 2.01 s in CI against the 2 s limit. It was 1.58 s on the local machine, which I had flagged as the query to watch, and I was ready to guess that the query was just heavy. The plan showed otherwise: 1,079 ms of 1,103 ms was Postgres compiling the query just in time (JIT), for a query that runs in 8 ms without it. The compile time varies with the machine, which is why CI tipped over. Fixed at the root, not by touching the limit: the dashboard's database connection now sets `jit=off`, with a test. The slowest of 126 queries is now 0.05 s.
**Why it matters:** The limit worked as intended, and the shortcut (raise it, or trim the query) would have hidden a cost every card was paying.
**Generic vs specific (#skill):** generic: when a short query is slow, read the plan's JIT line before tuning the SQL; for a dashboard of short queries, turn JIT off at the connection. Specific: Postgres 14+ defaults.
**Tags:** #skill

## 2026-12-02 · Stage 7B · CI found what my data could not hide
**Type:** surprise
**What happened:** With the speed limit fixed, CI's browser tests ran for the first time and two failed, both only on CI's small (0.1) data. (1) On a phone, /revenue overflowed by 20 px: on small data the cohort card shows a long message ("Too few accounts to compare cohorts under 10 a quarter"), and every headline figure was set not to wrap, so it widened its card. Fixed in the figure component: a short figure still stays whole, a long message wraps. (2) The Risk page search check assumed several reps own deals at risk; on small data one rep owns all 3, so searching that rep could not narrow the list. The check now takes its search terms from the table itself. I reproduced both before changing anything by dropping CI's own snapshot artifact into the web app and running the tests against it; afterwards both datasets pass all 37.
**Why it matters:** My full-size data hid a layout bug and a data-dependent test. Small data is the harsher test of both.
**Generic vs specific (#skill):** generic: run the browser tests on the CI dataset too (download its snapshot artifact), and never let a test name a specific record. Specific: small-data empty-state messages.
**Tags:** #skill

## 2026-12-03 · Stage 7B · Owner: skeleton loading
**Type:** decision
**What happened:** The owner asked that anything still loading show the shape of what is coming, with a soft light moving across it (a skeleton loader), including inside lists such as the cohort accounts. Cards used to show one generic pulsing block and the list windows plain "Loading…" text. Now one shared placeholder serves every card, number tile, the rep window, every list window, the account-health list and the funnel and source lists: bars for chart cards, rows for table cards, a number and a line for tiles. It is announced once as "Loading", the shapes are decoration, the colours are design tokens, and motion stops for anyone who asks their system for none. Two browser tests hold the data back and check the placeholders for a page of cards and for a list window.
**Why it matters:** Data is fast, so this rarely shows; when it does, the page keeps its shape and nothing jumps when the data arrives.
**Tags:** decision

## 2026-12-03 · Stage 11 · The skill and the field guide, version 1
**Type:** decision
**What happened:** With the demo published, the owner asked for the method to be repeatable in about a day on a different dashboard (logistics is next, with an interactive map), and for the journal to be synthesised into the skill and into a guidelines document. Built from the journal's 117 entries, the plan and the repo: `skill/dashboard-in-a-day/` (a main file of about 1,300 tokens, six references loaded only when a step needs them, three templates, two examples including a draft logistics brief for the owner to correct) and `docs/guide/field-guide.md` for the owner. The skill is installed by a link from the user skills folder to the repo copy, so there is one source, reviewed through pull requests.
**What it showed:** The keep, adapt or replace map was measured, not guessed: about 25 web source files have no payments vocabulary at all (the card and table frames, filters, tokens, formatting), while forecast, rep, funnel and cohort files are clearly specific. The chart kit already ships a choropleth, a bubble map, a route map and a globe, none used here, so the map is written up as a spike first. Every path and component name the map names was checked to exist.
**Not done:** the plan's acceptance test for this stage (a dry run on a logistics domain reaching its data gate from the skill alone). The first real logistics run is that test, and the skill tells it to log every gap. The one-day target is a target, not a measurement.
**Why it matters:** The decisions that took your review rounds to reach (filters, clicks, sorting, totals, loading, theme) are now where the next project starts, not where it ends.
**Generic vs specific (#skill):** generic: write a skill from the dated lessons, keep the main file short and put detail where a step can find it; measure a file map instead of guessing. Specific: none.
**Tags:** #skill

## 2026-12-03 · Stage 7B · Owner: a Docs page (data model, dictionary, metrics)
**Type:** decision
**What happened:** The owner asked for a Docs page so a newcomer can understand the data behind the dashboard: a data dictionary, how the tables relate (ideally interactive) and the semantic layer, in the dashboard's own design. They left the design to me. I built it as three tabs: Data model (all 52 tables in three columns, staging, intermediate and marts, with a lineage view and a joins view, hover to trace a chain, click for a side panel), Data dictionary (searchable, every column with its type) and Metrics (the 29 written definitions with the mart column each is computed from, and the dimensions each semantic model can be sliced by). Nothing on it is hand-written: `scripts/export_docs_data.py` generates `web/src/docs/docs.generated.ts` from the schema contract, the dbt manifest and catalog, and `metrics/metrics.yml` (rule 3). `make docs-data-check` is part of `make accuracy`.
**What it showed:** (1) The dbt manifest lists only the columns documented in YAML (68 of 335 mart columns), so the dictionary had to read the database catalog (`make dbt-docs`) to be complete. (2) Only 5 of 335 mart columns have a description, so the page says so openly instead of looking finished. Describing the rest in `_marts.yml` is the next job and the page picks it up on regeneration. (3) The sources declare few joins between marts (4 dbt tests, 1 shared entity), so I added a third, labelled kind: "same key column name", drawn dashed and never presented as declared. (4) One `edge_cases` entry in `metrics.yml` ("Company level: totals first...") has an unquoted colon, so YAML reads it as a mapping, not text. The page renders it as written; the source is untouched.
**Checks:** the page holds no figures from the data. `make accuracy` passes (206,224 recalculated figures agree, 0 cards not checked, 44,116 figures agree with the semantic layer), and now includes the docs-data check. Typecheck, 213 unit tests, lint and 41 e2e tests pass. The e2e nav-order test now expects the Docs link: an owner-requested addition, not a loosened check.
**Why it matters:** The page cannot drift from the contract, the dbt project or the metric dictionary, and it shows where the documentation is thin.
**Generic vs specific (#skill):** generic: generate documentation from the machine-readable sources and show the coverage gap on the page; label inferred relationships as inferred. Specific: none.
**Tags:** decision, #skill

## 2026-12-03 · Stage 7B · Owner: close the Docs page gaps (correction to the entry above)
**Type:** decision
**What happened:** The owner asked me to fix the gaps and caveats the Docs page had, rather than list them. (1) Every mart and intermediate column now has a written description and a data type in the dbt YAML (335 mart and 70 intermediate columns, all 27 marts and 8 intermediate models; 5 existing descriptions kept untouched): the page said 5 of 335. I wrote them from reading each model's SQL. Intermediate models now have their own `_intermediate.yml`. Columns are in database order. (2) The joins the page had to infer are now declared: 30 new `relationships` tests in `_marts.yml`, covering every `account_id`, `owner_id`, `rep_id` and `stage` link to a dimension. The page no longer draws any inferred join. (3) The unquoted colon in `metrics.yml` (pipeline_coverage edge case) is quoted. (4) Regenerating the page no longer needs the database: it reads columns, types and descriptions from the dbt YAML. `make docs-data-check` (in `make accuracy`) fails if a column has no description or no type, or if the YAML and the real database disagree on any column or type.
**What it showed:** One of the new tests was wrong, not the data. I declared `fct_target_daily.date_day` as a key of `dim_date`, and 671 dates failed: targets run to the end of the current quarter (2026-12-31) while the calendar stops at the as-of date (2026-10-31). I removed my own wrong declaration and said why in that column's description. No data, model or existing test was changed. All other tests pass (306 in `make transform`). The earlier entry's numbers (5 of 335 described, 4 declared joins) are now out of date.
**Generic vs specific (#skill):** generic: when a doc page has to infer something, declare it as a test instead, and let the test tell you when the assumption is wrong; make the docs generator fail on an undocumented column so coverage cannot slip back. Specific: none.
**Tags:** decision, #skill

## 2026-12-03 · Stage 7B · Owner: a focus view for the Docs graph
**Type:** decision
**What happened:** The owner asked for an expanded, focused view of the data model graph, keeping the overview as it is. An Expand button (enabled once a table is selected) opens a full-screen canvas with that table in the middle and its columns listed on every card. Lineage spreads what it is built from to the left and what is built on it to the right; Joins draws a star, with a line from the key column on one card to the key column on the other. Hovering a card shows its full detail beside the canvas, clicking one moves the focus to it, Esc closes. No new library: it is drawn in SVG like the overview, and the layout is pure code with tests (every table, both views: the chosen table is central, lineage arrows run left to right, each join lands on a column its card lists, nothing overlaps).
**What it showed:** Two mistakes caught on sight, not by tests: a card component defined inside the render function would have remounted on every hover (flicker), so cards are drawn by a plain function; and centring the chosen table clipped its neighbours at the screen edge, so the canvas now scales to fit, down to 75%, and scrolls only past that. Deep tables (for example fct_deal_forecast, six levels of lineage) still scroll sideways.
**Checks:** the page holds no figures from the data, so there is nothing for the accuracy test to recalculate; no data, model or metric changed. 219 unit tests and 42 e2e tests pass, plus typecheck and lint.
**Generic vs specific (#skill):** generic: keep the overview and add a focus view for the same data; never define a component inside another's render. Specific: none.
**Tags:** decision, #skill

---

## 2026-12-03 · Stage 7B · Owner: the Joins view works with no table picked (correction to the entry above)

The owner pointed out that Expand was disabled until a table was selected, so the relationships between tables could only be seen one table at a time. They wanted a whole-model overview, as in Power BI, and thought it a better default. Expand is now always available and opens the Joins view of the whole model: staging tables in one column per source system, marts below with dimensions in the middle and facts either side, and a line from each key column to the column it matches. Cards list only their join columns until "+ more columns" is used. Clicking a card focuses it; "Whole model" goes back. Lineage needs a table, so it is disabled until one is focused. Joins is now the default mode. Tables with no declared joins are listed under the canvas rather than drawn. The layout is pure code in `graph.ts` (`overviewLayout`) with tests: each joined table appears once, edges are anchored on key columns, and cards do not overlap.

**Generic vs specific (#skill):** generic: a relationship view should show the whole model first and focus second; do not gate it on a selection. Specific: none.

## 2026-12-03 · Stage 7B · Owner: tooltips on the join lines

The owner asked that touching a line in the relationship view explains it in a tooltip (not a panel): which table points to which, the cardinality, and the direction. Each join line now has an arrowhead at the table it points to, a `1` or `*` at each end (Power BI style), and a pointer-following tooltip with "Many to one", the two table.column ends, and where the join is declared (contract, dbt test or semantic entity). Lineage lines say which table is built from which. Cardinality is derived in `describeEdge` (`graph.ts`, tested): a declared join points at the key it references, so the `to` end is "one"; the `from` end is "one" only when its column is the table's primary key. Surprise: mart tables carry no primary key in the docs data, so uniqueness cannot be read from the target table. That rule is the stand-in. The result is that every mart join reads many-to-one. If we later declare mart primary keys, one-to-one joins will appear on their own.

**Generic vs specific (#skill):** generic: a relationship line should state direction and cardinality on hover, and the rule for cardinality should be written down where it is computed. Specific: none.

## 2026-12-03 · Stage 7B · Owner: make the selected table unmistakable, and quiet the lines

The owner found the orange lines as bright as the ring on the selected table, so nothing stood out. Now the focused table has a heavier ring plus a soft halo; lines that touch it are a dim orange (about 45% strength, brighter only for the line under the pointer); other lines are grey and nearly gone (10%) while a table is hovered. Hovering a table keeps it, its direct neighbours and the focused table at full strength and fades the rest to 25%, so its relationships stand out. Neighbours get a faint orange border, not the full ring. The same rules are on the small overview graph. Specific note: fading only follows the pointer, since in the focus views every card is already connected to the centre.

**Generic vs specific (#skill):** generic: emphasis needs a hierarchy (selected, related, background); do not give the lines the same strength as the selection. Specific: none.

## 2026-12-03 · Stage 7B · Owner: the whole-model view is the Data model page; everything else out

The owner said the whole-model view is exactly what they want and the rest is too complex. The Data model tab is now that view, on the page itself: no Expand button, no popup layer, no separate small overview graph or its search box. Clicking a table still focuses it (with Lineage and Joins), the line tooltips stay, and every selection has a way back: "Whole model", Esc, or clicking the selected table again; in the dictionary a table row opens and closes on click. Removed the old overview layout code and its tests. Bug found while testing: the dictionary's rows fought the browser's own open/close toggle, so a click opened and instantly closed a table; the rows are now fully controlled. Mistake: I ran Prettier over all of `web/src`, which reformatted about 720 files that were not mine. I reverted them from git, and the tree matches what it was apart from the Docs work. Prettier should only be run on named files in this repo. #skill

## 2026-12-03 · Stage 7B · Owner: just the relationships, expandable, with pinning (correction to the entry above)

The owner clarified: the Data model tab should be only the whole-model relationship view, with an expand icon for full screen (inline it is too small). Hovering a table highlights its relationships; clicking pins that, so the page can be scrolled and a relationship inspected without the highlight moving. Lineage is cut: it complicated things. Done: `ModelView` (renamed from FocusCanvas) shows only the join overview; the single-table focus layout, the Lineage/Joins toggle and "Whole model" button are gone, with their tests. Click pins (shown in the URL as `#model/<table>`), clicking the pinned table or "Unpin" or Esc lets go; hover is ignored while pinned, but line tooltips still work. Expand fills the screen; Esc leaves it. My previous reading ("keep focus and lineage inside the view") was wrong; the owner wanted less.

**Generic vs specific (#skill):** generic: when the owner says "simplify", remove the feature, not just its entry point. Specific: none.

## 2026-12-03 · Stage 7B · Owner: zoom and pan, with a safe range

The owner wanted to zoom (button or gesture) and move around the model like a canvas, but not endlessly. Added to `ModelView`: zoom out / reset / zoom in buttons with the percentage shown, a trackpad pinch or Ctrl+wheel, the `+`, `-` and `0` keys, and drag on empty canvas to pan; a plain wheel scrolls. The range is set in `zoomRange` (`graph.ts`, tested): the smallest zoom is the one where the whole model just fits the window (never below 15%), the largest is 150%, so the picture can never be lost in empty space, and the buttons disable at each end. Panning is the box's own scrolling, so it cannot go past the picture either. Zooming keeps the point under the pointer still. A drag does not count as a click on the background, so it does not let go of a pinned table. Touch screens scroll natively and use the buttons.

**Generic vs specific (#skill):** generic: bound zoom by the content (fit at the low end, a fixed cap at the high end) and let native scrolling do the panning. Specific: none.

## 2026-12-03 · Stage 7B · Owner: section headings, and where the intermediate models went

The owner noticed Marts had a heading but Staging did not, and asked where the intermediate models were. Staging showed only source-system names (Billing, CRM...), and the eight intermediate models were silently dropped from the picture because they have no declared joins (their link to staging is lineage, which we cut). Now the canvas has three consistent headings, Staging, Intermediate and Marts. Intermediate models are a grid of cards with a note that they have no declared joins, so there are no lines; they can be pinned and read like any table. The "not shown" list now holds only the four non-intermediate tables with no joins. Lesson: a view that drops tables must say so on the picture, not only below it. #skill

## 2026-12-03 · Stage 7B · Owner: a side panel you can widen

The owner asked to drag the side panel wider, over the graph's space, in both the page and full screen. Added a drag handle on the panel's left edge: drag it, or focus it and use the arrow keys, double-click to reset. It stops at 260px at the narrowest and 70% of the view at the widest, so neither the panel nor the canvas can be lost. The width is remembered (browser storage) and shared by both modes; the canvas re-fits to the space left. Hidden on phones, where the panel sits under the canvas. #skill: a resizable pane needs both limits and a reset.

## 2026-12-03 · Stage 7B · Owner: filter metrics by dashboard page, and show formulas

Two Docs changes to the Metrics tab. (1) The filter was by owner (Sales, Finance...); the owner wanted it by the page the figure appears on. Nothing in the repo recorded that (only about half the metrics name a dashboard card), so each of the 29 metrics in `metrics/metrics.yml` now has a `page:` line. The generator checks it against the page names in `web/src/App.tsx`, so a renamed page fails the build instead of drifting. I placed the ones without a card link by reading what each page shows; `target_attainment` (Team) and `sales_cycle_days` (Forecast) are judgement calls the owner may want to move. (2) Each metric card now shows its formula, generated from the dbt semantic layer (`sum(col)`, `a / b`, or the derived expression), with the definitions of what it is built from, for example failure_rate = failed_transactions / transactions. Six metrics are not in the semantic layer yet (NRR, GRR, both logo churns, top-10 concentration, stage probability), so they have no formula; the card says so rather than showing nothing. #skill: show a formula from the semantic layer, never retype it.

## 2026-12-03 · Stage 7B · Owner: define the six metrics in dbt, and make semantic-check fail on a gap

The Docs formulas showed six metrics with no dbt definition. That was a gap in what I built, not a decision: nothing recorded a reason. Five are now defined in dbt and the sixth has its reason in writing.

- **Defined in dbt:** `stage_probability` (ratio of two sums on `fct_stage_probability`); `logo_churn_contract` and `logo_churn_silent` (new column `dim_accounts.logo_churn_12m_value`, plus a case expression for the silent count); `net_revenue_retention` and `gross_revenue_retention` on a new mart `fct_revenue_retention` (one row per customer and month: revenue now, revenue 12 months earlier, the smaller of the two). It has its own tests: unique per account and month, no negatives, kept never above either side.
- **Not expressible:** `top10_revenue_concentration`. It needs the 10 largest accounts inside the period the reader picks; MetricFlow has no ranking, and a fixed ranking column would ignore the date filter. It carries a `semantic_layer_gap` reason in `metrics/metrics.yml`, shown on the Docs page.
- **semantic-check now fails** when a dictionary metric is neither defined in dbt nor given a `semantic_layer_gap`, and when a metric dbt defines still carries a stale reason.
- **Accuracy:** the dashboard's NRR and GRR cards, the stage probability card, and golden queries for the two churn metrics are compared with MetricFlow (45,361 figures, 47 metrics, 45 cards). The retention sums have no card; they are recalculated from `dim_accounts` and `fct_revenue_monthly` without the new mart and held against the layer.
- **Surprise (found by the new comparison):** for a To date after the last month with revenue (Nov/Dec 2026), the NRR and GRR cards showed 0% while the layer had no figure. A month with no data is not 0% retention, so both cards now return nothing there. Generated card registry regenerated.
- **Still not checked:** `top10_revenue_concentration` is compared with the `top_accounts` card only, not with a MetricFlow figure.

#skill: when a documentation page exposes a gap (a metric with no formula), make the check that enforces the rule fail first, then close the gap; a "not yet" in the UI should be a written reason in the source. Generic: the strict check and the reason field. Domain-specific: retention needs a per-account, per-month grain.

## 2026-12-04 · Stage 7B · Owner: the app is not optimised for mobile

The owner reported the top bar, the charts and the Docs page as broken on a phone. I audited all seven pages at iPhone size (390px) with Playwright screenshots and measurements before changing anything. The page itself never scrolled sideways (an earlier test already guarded that), so the e2e suite had nothing to say: the damage was inside the cards. Findings and fixes:

- **Top bar:** it touched both screen edges, the page links were cut off mid-word with no sign they scroll, and on Docs the current page was out of sight. Now it has a margin, respects the notch (`viewport-fit=cover`, safe-area insets), scrolls with the current page centred, and fades at an edge with more behind it. The row re-centres after the fonts load (a first version missed by 13px because the fonts changed the row's width after it was positioned). A tap target of about 40px.
- **Charts:** drawn at desktop ratios (16 / 5 on a 300px card is a 90px sliver) with desktop margins, so axis labels collided and bars were tiny. Bar, line and waterfall charts now take a taller shape and tighter margins on a phone (`lib/compact.ts`). The Sankey, whose side margins left no room for the flow, keeps a readable minimum width and scrolls sideways inside its card (`components/ScrollX.tsx`).
- **Sideways scrollers** (tables, matrices, the funnel) had no cue they scroll; they now show an edge shadow (`.scroll-cue`).
- **Docs:** the model canvas's grid had no explicit column, so the wide canvas stretched the panel below it past the screen and cut its text. The column is now `minmax(0, 1fr)`.
- **Touch:** on coarse pointers small buttons keep their look but get a tap area of about 40px (a pseudo-element, so nothing shifts). Cards use 16px padding on a phone; page titles are smaller.
- **Test:** e2e now checks the current page stays in view in the top bar and that a chart is tall enough to read on a phone.

Not done: the funnel still scrolls sideways at a phone width, and a few table-header sort buttons stay at their desktop size (their rows would grow). Both are noted, not hidden. The accuracy test was not rerun: no data, query, model or figure changed. #skill: audit responsive work with screenshots at the real device width, not by checking for page overflow; inner clipping is invisible to a scroll-width test. Generic: the compact hook, ScrollX, scroll cue. Domain-specific: none.

## 2026-12-05 · Stage 7B · Owner: tab title, link preview, and multi-select in the demo

- **Tab title (owner's call, my suggestion):** "SendFast RevOps Dashboard" (the dashboard covers pipeline, forecast, revenue, team and account risk, which is revenue operations), with the page first on each page: "Forecast · SendFast RevOps Dashboard". Was "SendFast revenue" on every page.
- **Link preview:** Open Graph and Twitter tags in `index.html` with a 1200x630 screenshot of the Forecast page (`web/public/og-image.png`). Crawlers don't run scripts, so every page shares one preview; the address is the Pages one (`sendfast-dashboard.pages.dev`) and must change if the site moves to a custom domain. Unfurl check only possible once deployed.
- **Multi-select in the static demo (owner decision):** the demo holds one filter with one value at a time because it answers from pre-computed files (20 MB for that); any mix of values over 12 reps and 11 corridors can't be pre-computed. Options put to the owner: run the data in the browser, multi-value one filter at a time, or a hosted live backend. **The owner chose a hosted live backend.** PLAN.md Section 2A already describes this (Stage 10: Worker proxy + Supabase, synthetic data only), so no rule is waived; rule 2 still holds for real credentials. It needs a hosted Postgres the owner creates, so the build waits on that. #skill: when a static demo can't hold a feature, say so with the arithmetic before building.

## 2026-12-05 · Stage 10 groundwork · Owner: hosted demo on Supabase, so multi-select works

The owner chose a hosted live backend for the demo (see the entry above) and said Supabase is available. I can't reach Supabase from this session, and the connection details should stay with the owner, so this change is the groundwork that needs no database: the Worker allows listed origins only (`ALLOWED_ORIGINS`, with tests), the page reads its API address from `VITE_API_BASE` (empty locally, so nothing changes), `build:hosted` builds the page in live mode (where the one-value-at-a-time limit does not apply), and `deploy/cloud/` has a load script for the marts, a one-role SQL file (`bi_reader`, read-only, marts only) and the steps. Not tested against a real hosted database: the SSL setting for the Worker's connection and the user name for a pooler are the likely surprises, and Docker was not running here. Rule 2 stands: only synthetic data, and the credentials are the owner's to set as Worker secrets.

## 2026-12-05 · Stage 10 · Owner: the hosted demo works, multi-select included (preview, not yet live)

Built and tested the hosted demo with the owner's Supabase project. The marts (the `analytics` schema, 28 tables) are loaded there, a read-only `bi_reader` role reads them, and the Worker (`sendfast-dashboard`) answers from it through Cloudflare Hyperdrive. Credentials stayed with the owner (shell variables and Worker secrets); I never saw them.

- **Surprises, in order:** (1) my load script had an apostrophe inside a bash message that macOS's old bash read as an open quote; (2) three marts (`fct_rep_quarter`, `fct_sales_targets`, `fct_target_daily`) are *views* over `intermediate`, which is not hosted, so the script now copies their rows as ordinary tables; (3) the Worker could not hold a TLS connection to Supabase's pooler directly (`Connection terminated unexpectedly`). The quick fix, turning off certificate checking, was refused by the permission system and was not the right answer anyway; Hyperdrive keeps verification on and is what the plan names; (4) Cloudflare answers 403/1010 to Python's default client name, which made the first comparison fail every card.
- **Check:** `make hosted-check` (new) asks every card of the local server and the hosted Worker, with no filter, with the period, and with several values of each filter at once. 194 of 194 answers match (decimals within 1e-9; 3500.0 and 3500 count as equal). Aggregates only.
- **In a browser:** on the preview, two segments and two reps selected together load with data, and the address keeps them. Under the burst of about 40 cards at page load, an occasional request returns 502 and the page's one retry recovers it; no error shows. The likely cause is many simultaneous connections; not yet pinned down.
- **Not done:** the live address still serves the static demo with its one-value limit; promote after the owner agrees. Hyperdrive connections cannot send session settings, so the role needs `statement_timeout` set on it (a one-line `alter role`; owner runs it). `ALLOWED_ORIGINS` now lists the live and preview addresses.
- #skill: when a hosted path fails with a vague connection error, read the Worker's own log first (`wrangler tail`); when two servers should agree, compare numbers with a tolerance and treat 3500.0 and 3500 as the same.

## Owner notes

_(Your own words, any time. Rough is fine.)_

---

## Content bank

| Idea | Format | Draws from |
|---|---|---|
| "I let AI build my dashboard without ever seeing the data" | LinkedIn, article | idea; gates; SDK decision |
| "I asked AI to tear my plan apart first" | LinkedIn, X | critical review |
| What's actually free in Metabase embedding (and what isn't) | Technical article | SDK decision |
| The hub principle: swapping CRMs with one map file | Article, video | hub principle; (later) Salesforce swap |
| Pricing tables need effective dates | X thread | rates |
| Case study: full revenue loop for a B2B payments API | Case study, book | all entries |

---

## What I'd tell someone starting this

- Get the plan critiqued before you build.
- Check what's free in production before you build the demo.
- Put the messiness where it really lives (for revenue data: the CRM).

---

## Metrics of the build

| Stage | Started | Gate passed | Loops at gate | Notes |
|---|---|---|---|---|
| Planning | 2026-11-23 | n/a | n/a | Plan v2 finalized |
| 0 Scaffold | 2026-11-23 | 2026-11-23 | 4 local + 1 CI | one false pass (untracked files) |
| 1 Contract | 2026-11-23 | 2026-11-23 | 3 | validator caught a YAML bug in the contract |
| 2 Mapping | 2026-11-23 | 2026-11-23 | 4 | sqlfluff templater swap |
| 3 Generator | 2026-11-24 | 2026-11-24 | 6 | warm-up, story robustness, lint; then UTC everywhere |
| 4 Transformations | 2026-11-24 | 2026-11-24 | 4 | reserved word, sqlfluff macros, version-pinned tests |
| 5 Golden numbers | 2026-11-24 | 2026-11-24 | 1 | 17/19 then 19/19 after the owner-approved key change |
| 6 Metabase | 2026-11-24 | 2026-11-24 | 2 | stale API key within one make run; activation clipped by the window |
| 7 Front end | 2026-11-24 | 2026-11-27 | 3, then passed | e2e picked up by unit runner; two slow-laptop timeouts; Metabase removed |

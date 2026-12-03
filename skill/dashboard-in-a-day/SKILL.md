---
name: dashboard-in-a-day
description: Use when the user wants to start a new analytics dashboard from an objective ("a logistics dashboard", "a churn dashboard") the way the SendFast revenue dashboard was built - a made-up business with planted stories, independent expected values, dbt marts, committed SQL cards, an accuracy test, a React dashboard and a static demo. Runs an intake, forks the reference repo, and applies the design decisions already made. Not for changing the SendFast project itself.
---

# Dashboard in a day

The SendFast revenue dashboard took eleven days (2026-11-23 to 2026-12-03). Most of that was review rounds on decisions that are now made and written down. This skill starts the next dashboard from them.

- **Reference repo (the template, never edit it):** `/Users/olanari/Galaxy/BlackSmith.Studio/Metabase Projects/sendfast-b2b-payments-revenue-dashboard`, GitHub `frankolanari/sendfast-b2b-payments-revenue-dashboard`. Live demo: https://sendfast-dashboard.pages.dev
- Its `JOURNAL.md` is the full story (117 entries). `docs/guide/field-guide.md` is the short version for the owner.

## The method

Truth first, and every figure checked against it. Invent the business with a past and a few planted stories. Write what each metric means, and compute the expected values from the invented world in plain code before any SQL exists. Build marts so each rule lives in one place. Serve committed SQL files to a React app through a read-only server. An accuracy test then recalculates every figure the screen can show, without SQL, and compares it with what the server returns. Gates stop each phase until its checks pass, and a check is never loosened to pass.

## Steps

1. **Intake, with the owner.** Read `references/intake.md`, fill `templates/brief.md` by asking, and save it as `docs/brief.md`. Do not guess the business, the metrics or the stories. Stop until the owner approves the brief.
2. **Plan, then have it criticised.** Write `PLAN.md` with the reference's section headings. Ask for a critical review before building (the first review found weaknesses in an afternoon that would have cost days).
3. **Fork.** New folder, new git repo, new name. Copy per `references/architecture.md` (keep, adapt, replace). Copy `templates/CLAUDE.md` in as the project's `CLAUDE.md`.
4. **Build in phases** (`references/day-plan.md`), one at a time, each ending in a gate command, a journal entry and a PR with green CI.
5. **Apply the decided design from the first page** (`references/dashboard-design.md`). Do not re-ask the owner what is already decided there; ask only what the brief makes new.
6. **Look before showing.** Open every screenshot, view every page on a phone and on the small CI dataset, and run the accuracy test, before asking the owner to review anything.
7. **Journal as you go** (`templates/journal-entry.md`): every gate pass, failure, owner decision and surprise, tagged `#skill` with what is generic and what is specific. Never edit old entries; add a correction.

## Rules that never bend

The full list is `templates/CLAUDE.md`. The ones that decide whether the result can be trusted:

- Expected values come from the invented world, written before the SQL, and tolerances are fixed before the first run.
- A test, answer key, tolerance or contract changes only with the owner's approval, logged with the reason. Fix the code, not the check.
- Every metric is computed once, in a mart. No business logic in the browser or the server.
- Every figure on screen is covered by the accuracy test, and what is not covered is printed every run.
- UTC everywhere; a fixed as-of date; never `now()`.
- The browser can only ask for committed queries, as a role that can only read the marts.
- Never handle a credential. Anything needing the owner's account or a token is a human step: write the exact command.

## Ask the owner before

A change to what a metric means; any test, answer key, tolerance or contract edit; anything that needs an account, a token or a secret; publishing anywhere public; removing a feature; reversing an earlier owner decision (say that it reverses one). Keep questions short, and end a long discussion with a yes-or-no list.

## Look up (read only when the step needs it)

| Need | File |
|---|---|
| Questions that turn an objective into a brief | `references/intake.md` |
| The phases, gates and checkpoints | `references/day-plan.md` |
| What to keep, adapt or replace, file by file | `references/architecture.md` |
| Data truth, definitions and the accuracy test | `references/data-and-accuracy.md` |
| Page, card, table, filter and click decisions | `references/dashboard-design.md` |
| Traps already met, as symptom and rule | `references/pitfalls.md` |
| A filled brief to copy the level of detail from | `examples/` |
| A map in the dashboard | `references/dashboard-design.md`, section "Maps" |

## First real run

The logistics project is the first test of this skill. Record in the new project's journal every place this skill was unclear, wrong or missing something, and fix the skill in the reference repo's `skill/` folder after. The skill is done when a run reaches its data gate from this folder alone.

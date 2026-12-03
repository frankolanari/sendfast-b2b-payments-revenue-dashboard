# Traps already met

Symptom, cause, rule. Dates point to `JOURNAL.md` in the reference repo.

## Gates and process

| Symptom | Cause | Rule |
|---|---|---|
| A gate passed and checked nothing | Files untracked, so a file-based lint saw none | Read the gate's output, not just its exit code; stage new files before running a file-based gate [2026-11-23, 2026-11-27] |
| A tag marks the wrong commit | Tagged before the merge was compared | Compare the merged tree with the approved commit before tagging; a wrong tag is a false claim [2026-11-23, 2026-11-27] |
| Merges blocked after renaming a CI job | Branch protection names the old job | Rename the protection with the job [2026-11-27] |
| The unit runner ran the browser tests | Runner scopes overlap | Scope each runner to its folder [2026-11-25] |
| A timing gate fails on a busy laptop | The gate also measures the machine | Check sleep logs, swap and neighbouring containers; never raise a limit to pass [2026-11-25] |
| All checks green in CI, wrong at full scale | The small scale puts the edge case in no cohort | The full-scale local run is the real gate; run both [2026-11-24] |
| An old test had been failing for days | Only the touched tests were run | Run the whole set before every commit [2026-11-29] |
| A failure moves between runs | Someone is editing the database | Check for concurrent writes before debugging [2026-11-30] |
| Passes locally, fails in CI | Different data scale or a clean environment | Rehearse on a fresh database at CI's size; download CI's snapshot and run the browser tests on it [2026-11-30, 2026-12-02] |
| A test names one rep or company | It only holds on that data | Take search terms from the table itself [2026-12-02] |
| A count read right after typing is stale | No waiting for the table to update | Poll or use retrying assertions; never read a count at once [2026-12-02] |
| A new button breaks "no buttons in this table" | Sort buttons now sit in headings | Scope assertions to body rows [2026-12-02] |
| Ambiguous test locators | Two controls share an accessible name | Give controls distinct names (also better for screen readers) [2026-12-02] |
| A plan contradicts itself | Written at two moments | Resolve in the contract before building; note which won [2026-11-23] |
| A request needs data that is not there | The brief named a category the source lacks | Check every named category against source columns first; say so rather than guess [2026-11-29] |

## Data and definitions

| Symptom | Cause | Rule |
|---|---|---|
| A golden metric is off by a few entities | The key expects knowledge the warehouse cannot have | Re-run the truth under each candidate definition before touching SQL [2026-11-24] |
| Confident wrong number near the window edge | Censoring (first-event metrics, months-since) | Null or flag; never render incomplete cells as values [2026-11-24, 2026-11-25] |
| Figures with one name disagree across pages | Two different sums under one label | Reconcile same-name figures across pages; name the basis on each [2026-12-01] |
| A figure that no check sees | Arithmetic done in the browser | Move it into the query [2026-11-30] |
| A rule is written twice | A card re-implements a mart rule | Row rules as mart columns; a source scan test fails on a rewrite [2026-11-29, 2026-11-30] |
| A metric layer "works" but is ignored | An accepted setting that does nothing (dbt 1.12 drops `fill_nulls_with`) | Compare results on empty and part periods; read the generated SQL [2026-11-30] |
| Day ranges answered at month grain | Semantic model coarser than the filter | Model at the finest grain the screen filters by [2026-11-29] |
| A history table does not add up | It stops short of the current state | Check it ends at the live row before building on it [2026-11-27] |
| A forecast ran high every quarter | It used "ever won" rates for a one-quarter horizon | Backtest before showing; use in-period rates [2026-11-27, 2026-12-01] |
| The SQL linter needs a live database | sqlfluff's dbt templater connects to one | Use the jinja templater plus `dbt parse` [2026-11-23] |

## Server and database

| Symptom | Cause | Rule |
|---|---|---|
| Queries read from disk fail on the Worker | No filesystem there | Generate SQL into the server bundle; the browser only sends names [2026-11-27] |
| A summary query became a long list that silently stops | A row cap | Enforce caps loudly; check the longest period [2026-12-01] |
| A filter change returns zero | The server runs an old copy of the queries | Run `make card-registry` (and check it in CI) after editing a card [2026-12-02] |
| A short query takes a second, more in CI | Postgres just-in-time compilation | `jit=off` on the dashboard connection [2026-12-02] |
| Unknown permission posture | The check was never made to fail | Try to misuse the role; give each write path its own role, or remove the write path [2026-11-24, 2026-12-02] |

## Front end

| Symptom | Cause | Rule |
|---|---|---|
| A colour looks wrong | A token name resolves to something else | Check what a token resolves to before relying on it [2026-11-29] |
| A card widens past a phone | A "no wrap" figure holds a long message | Allow messages to wrap; test on the small dataset and at phone width [2026-12-02] |
| Green tests, useless screenshots | Captured mid-animation | Wait for animations; look at every image [2026-11-25] |
| Selects look off | The browser's own arrow ignores padding | Draw the arrow inside the box [2026-12-02] |

## Environment (this machine; re-check on a new one)

| Symptom | Rule |
|---|---|
| `git push` to GitHub hangs or fails with the macOS keychain | Push with the GitHub CLI as the credential helper (`git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`); confirm with `git ls-remote` |
| `wrangler pages project create` fails and deploys nothing (Wrangler 4 delegation) | Add `--force` once at creation, then deploy normally; run from an empty folder |
| The Cloudflare CLI cannot create API tokens (403) | The owner creates a token limited to Pages edit in the dashboard and stores it with `gh secret set` themselves; an agent must not |
| A chart-library install carries the owner's token | Human step, done once; keep the result as source so CI never needs the account |
| The first shell command or file creation in a session is asked for facts by a hook | State the facts it asks for and retry. Commands that delete recursively or reset a branch are flagged as destructive, even when they only appear as text in a heredoc |
| Local servers down after a restart | Start Docker, then `make up` and `make dev` |

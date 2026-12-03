"""Static snapshot for the hosted demo (PLAN.md Stage 7): every card for every preset.

    uv run python scripts/export_snapshot.py                     # -> web/public/snapshot/*.json

Presets are what the front end offers in snapshot mode: each fixed period, combined with at
most one page filter value, and (for Account 360) the accounts a visitor can reach from the
default view. Cards are asked of the dashboard server, so the demo shows exactly what live
mode would. Synthetic data only. Output is gitignored and rebuilt on deploy.
"""

from __future__ import annotations

import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import card_content as mc
from golden_check import dashboard_url, query_card

OUT = mc.ROOT / "web" / "public" / "snapshot"
# Mirrors web/src/state/filters.ts PERIODS (checked by a test).
PERIODS: dict[str, tuple[str | None, str | None]] = {
    "t12": ("2025-11-01", "2026-10-31"),
    "sep2026": ("2026-09-01", "2026-09-30"),
    "y2025": ("2025-01-01", "2025-12-31"),
    "all": (None, None),
}
# Calendar periods the demo also offers (web/src/components/PeriodPicker.tsx).
EXTRA_PERIODS: dict[str, tuple[str | None, str | None]] = {
    "q:2026-4": ("2026-10-01", "2026-12-31"),
    "q:2026-3": ("2026-07-01", "2026-09-30"),
    "m:2026-10": ("2026-10-01", "2026-10-31"),
}
# The basis switch's default; "selected period" sends none (web/src/state/filters.ts).
BASIS_DAYS = "90"
AS_OF = "2026-10-31"
FILTERS = ("segment", "lead_source", "owner_id", "corridor")
ACCOUNT_SOURCES = (
    "deals_list",
    "accounts_at_risk",
    "top_accounts",
    "top_deals",
    "attention_deals",
)
DEFAULT_ACCOUNT = "10000006"


def quarter_of(date_to: str | None) -> tuple[str, str]:
    """The quarter a period ends in, never past the data (web/src/state/filters.ts)."""
    end = min(date_to or AS_OF, AS_OF)
    year, month = int(end[:4]), (int(end[5:7]) - 1) // 3 * 3 + 1
    last = {1: "03-31", 4: "06-30", 7: "09-30", 10: "12-31"}[month]
    return f"{year}-{month:02d}-01", f"{year}-{last}"


def key(params: dict[str, str]) -> str:
    """The lookup key the front end builds: parameters sorted by name."""
    return json.dumps(dict(sorted(params.items())), separators=(",", ":"))


def presets(
    accepted: list[str],
    values: dict[str, list[str]],
    periods: dict[str, tuple[str | None, str | None]] = PERIODS,
) -> list[dict[str, str]]:
    """Distinct parameter sets for a card: period x (no filter, or one filter value)."""
    seen: dict[str, dict[str, str]] = {}
    for date_from, date_to in periods.values():
        base = {}
        if date_from and "date_from" in accepted:
            base["date_from"] = date_from
        if date_to and "date_to" in accepted:
            base["date_to"] = date_to
        if "quarter_start" in accepted:
            # The quarter the period ends in, never past the data (filters.ts).
            end = min(date_to or AS_OF, AS_OF)
            month = (int(end[5:7]) - 1) // 3 * 3 + 1
            base["quarter_start"] = f"{end[:4]}-{month:02d}-01"
        bases = [base, {**base, "basis_days": BASIS_DAYS}] if "basis_days" in accepted else [base]
        singles: list[dict[str, str]] = [{}]
        for name in FILTERS:
            if name in accepted:
                singles += [{name: v} for v in values[name]]
        for single in singles:
            for start in bases:
                p = {**start, **single}
                seen[key(p)] = p
    return list(seen.values())


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args(argv)

    contract = mc.load_parameters()
    cards = {Path(c.source).stem: c for c in mc.load_cards()}
    base = dashboard_url()

    def run(job: tuple[str, dict[str, str]]) -> tuple[str, dict[str, str], dict[str, Any]]:
        slug, params = job
        try:
            return slug, params, query_card(base, slug, params)
        except RuntimeError as err:
            raise RuntimeError(f"{slug} {params}: {err}") from err

    def run_all(jobs):
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            return list(pool.map(run, jobs))

    # Filter values come from the same cards that feed the dropdowns.
    values: dict[str, list[str]] = {}
    for name in FILTERS:
        spec = contract[name]["values"]
        if "static" in spec:
            values[name] = list(spec["static"])
        else:
            slug = next(s for s, c in cards.items() if c.name == spec["card"])
            values[name] = [str(r[0]) for r in run((slug, {}))[2]["rows"]]

    def offered(slug: str) -> dict[str, tuple[str | None, str | None]]:
        every = PERIODS | EXTRA_PERIODS
        if slug != "attention_deals":
            return every
        # The risk page asks for deals over the whole quarter its period ends in.
        return every | {f"{k}:quarter": quarter_of(to) for k, (_, to) in every.items()}

    jobs = [
        (slug, p)
        for slug, c in cards.items()
        if "account_id" not in c.params
        for p in presets(c.params, values, offered(slug))
    ]
    results = run_all(jobs)

    # Accounts reachable from the default view: the drill targets.
    accounts = {DEFAULT_ACCOUNT}
    # The default views: 12 months on most pages, the current quarter on the Overview.
    opening = (PERIODS["t12"], EXTRA_PERIODS["q:2026-4"])
    for slug, params, out in results:
        dated = {k: v for k, v in params.items() if k.startswith("date_")}
        default = set(params) <= {"date_from", "date_to", "basis_days"} and (
            not dated or (dated.get("date_from"), dated.get("date_to")) in opening
        )
        if slug in ACCOUNT_SOURCES and default:
            col = [c["name"] for c in out["columns"]].index("account_id")
            accounts |= {str(r[col]) for r in out["rows"]}
    account_jobs = []
    for slug, c in cards.items():
        if "account_id" not in c.params:
            continue
        for account in sorted(accounts):
            for p in presets(
                [x for x in c.params if x != "account_id"], values, PERIODS | EXTRA_PERIODS
            ):
                account_jobs.append((slug, {**p, "account_id": account}))
    results += run_all(account_jobs)

    args.out.mkdir(parents=True, exist_ok=True)
    files: dict[str, dict[str, Any]] = {}
    for slug, params, out in results:
        files.setdefault(slug, {})[key(params)] = out
    size = 0
    for slug, content in files.items():
        text = json.dumps(content, separators=(",", ":"))
        (args.out / f"{slug}.json").write_text(text, encoding="utf-8")
        size += len(text)
    print(
        f"snapshot: {len(files)} cards, {len(results)} results, {len(accounts)} accounts, "
        f"{size / 1e6:.1f} MB -> {args.out.relative_to(mc.ROOT)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

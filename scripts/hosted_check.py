"""The hosted demo answers every card exactly like the local dashboard server (aggregates only).

    HOSTED_URL=https://<worker>.workers.dev \
      uv run python scripts/dashboard_checks.py serve -- uv run python scripts/hosted_check.py

Each card is asked both ways with no filter, with the trailing-12-month period, and with several
values of each page filter at once (the multi-select the static demo cannot do). Prints card names
and counts only (rule 8).
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

import card_content
from golden_check import dashboard_url, query_card

T12 = {"date_from": "2025-11-01", "date_to": "2026-10-31"}
MULTI = {
    "segment": "smb,mid_market",
    "lead_source": "inbound,partner,paid",
    "account_id": "10000006",
}


def variants(accepted: set[str], reps: list[str], corridors: list[str]) -> list[dict[str, str]]:
    dated = {k: v for k, v in T12.items() if k in accepted}
    filters = {k: v for k, v in MULTI.items() if k in accepted}
    if "owner_id" in accepted:
        filters["owner_id"] = ",".join(reps[:3])
    if "corridor" in accepted:
        filters["corridor"] = ",".join(corridors[:3])
    out = [{}, dated, {**dated, **filters}]
    return [v for i, v in enumerate(out) if v not in out[:i]]


def hosted_card(base: str, slug: str, params: dict[str, str]):
    """Like query_card, with a client name (Cloudflare refuses Python's default: error 1010)."""
    request = urllib.request.Request(
        f"{base}/api/cards/{slug}",
        data=json.dumps({"parameters": params}).encode(),
        headers={"Content-Type": "application/json", "User-Agent": "sendfast-hosted-check"},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as err:
        raise RuntimeError(f"HTTP {err.code}: {err.read().decode()[:200]}") from err


def ask(base: str, slug: str, params: dict[str, str]):
    try:
        out = (hosted_card if base != dashboard_url() else query_card)(base, slug, params)
        return {"columns": out["columns"], "rows": out["rows"]}
    except RuntimeError as err:
        return {"error": str(err)[:60]}


def same(a, b) -> bool:
    """Equal, but decimals may differ by rounding (row order differs) and 3500.0 is 3500."""
    numbers = (int, float)
    if isinstance(a, numbers) and isinstance(b, numbers) and not isinstance(a, bool):
        return abs(a - b) <= 1e-9 * max(1.0, abs(a), abs(b))
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b, strict=True))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    return a == b


def main() -> int:
    hosted = os.environ.get("HOSTED_URL", "").rstrip("/")
    if not hosted:
        print("Set HOSTED_URL to the hosted Worker's address.")
        return 2
    local = dashboard_url()
    reps = [str(r[0]) for r in query_card(local, "filter_reps", {})["rows"]]
    corridors = [str(r[0]) for r in query_card(local, "filter_corridors", {})["rows"]]
    asked = failed = 0
    for path in sorted((card_content.QUERY_DIR / "cards").glob("*.sql")):
        card = card_content.parse_card(path.read_text(encoding="utf-8"), path.name)
        for params in variants(set(card.params), reps, corridors):
            asked += 1
            if not same(ask(local, path.stem, params), ask(hosted, path.stem, params)):
                failed += 1
                print(f"FAIL  {path.stem}: {sorted(params)} differs from local")
    print(
        f"{asked - failed} of {asked} card questions answered the same by the hosted demo "
        "(decimals within 1e-9)"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

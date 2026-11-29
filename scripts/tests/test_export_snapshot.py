"""The snapshot's presets must match what the front end offers."""

from __future__ import annotations

import calendar
import re

import card_content as mc
import export_snapshot as snap


def test_periods_match_the_front_end():
    """The periods the static demo offers are exactly the ones exported, with the same dates."""
    src = mc.ROOT / "web" / "src"
    ts = (src / "lib" / "period.ts").read_text(encoding="utf-8")
    as_of = re.search(r'export const AS_OF = "([\d-]+)"', ts).group(1)
    block = ts[ts.index("export const PRESETS") : ts.index("} as const;")]
    pairs = re.findall(
        r"(\w+): \{\s*label: \"[^\"]+\",\s*from: (\"[\d-]+\"|null),\s*to: (\"[\d-]+\"|null|AS_OF)",
        block,
    )
    value = {"null": None, "AS_OF": as_of}
    web = {k: tuple(value.get(v, v.strip('"')) for v in (a, b)) for k, a, b in pairs}

    picker = (src / "components" / "PeriodPicker.tsx").read_text(encoding="utf-8")
    listed = picker[picker.index("export const SNAPSHOT_PERIODS") :]
    offered = re.findall(r'"([^"]+)"', listed[: listed.index("];")])
    assert set(web) <= set(offered)
    for key in offered:
        if key not in web:
            web[key] = _calendar(key)
    assert web == snap.PERIODS | snap.EXTRA_PERIODS


def _calendar(key: str) -> tuple[str, str]:
    """Dates of a quarter (q:2026-4) or month (m:2026-10) key, worked out independently."""
    kind, value = key.split(":")
    year, number = (int(x) for x in value.split("-"))
    first, last = (number * 3 - 2, number * 3) if kind == "q" else (number, number)
    return (
        f"{year}-{first:02d}-01",
        f"{year}-{last:02d}-{calendar.monthrange(year, last)[1]}",
    )


def test_presets_are_period_by_at_most_one_filter():
    values = {"segment": ["smb", "enterprise"], "lead_source": [], "owner_id": [], "corridor": []}
    out = snap.presets(["date_from", "date_to", "segment"], values)
    assert len(out) == 4 * 3
    assert {"date_from": "2025-11-01", "date_to": "2026-10-31", "segment": "smb"} in out
    assert {} in out  # "All time" sends no dates
    assert all(len([k for k in p if k == "segment"]) <= 1 for p in out)


def test_cards_without_dates_are_not_repeated_per_period():
    values = {"segment": ["smb"], "lead_source": [], "owner_id": [], "corridor": []}
    assert len(snap.presets(["segment"], values)) == 2


def test_key_is_order_independent():
    assert snap.key({"b": "2", "a": "1"}) == snap.key({"a": "1", "b": "2"}) == '{"a":"1","b":"2"}'

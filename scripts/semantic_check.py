"""The metric dictionary and the dbt metrics agree (PLAN.md D7).

metrics/metrics.yml says what a metric means; the dbt metric files say how it is calculated.
Every dbt metric is either in the dictionary, with the same label and with the definition as its
description (whitespace aside), or marked `config.meta.supporting: true` (a part of another
metric). Every dictionary metric is either defined in dbt or carries a written
`semantic_layer_gap:` reason in metrics.yml saying why it cannot be yet; one with neither fails,
and so does a reason left on a metric dbt now defines. Prints the gaps and the supporting metrics.

Reads the semantic manifest that `dbt parse` writes; no database.

    uv run python scripts/semantic_check.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent.parent
METRICS_PATH = ROOT / "metrics" / "metrics.yml"
MANIFEST_PATH = ROOT / "dbt" / "target" / "semantic_manifest.json"


def _text(value: Any) -> str:
    return " ".join(str(value or "").split())


def _supporting(metric: dict[str, Any]) -> bool:
    return bool(((metric.get("config") or {}).get("meta") or {}).get("supporting"))


def problems(spec: dict[str, Any], dbt_metrics: list[dict[str, Any]]) -> list[str]:
    if not dbt_metrics:
        return ["dbt defines no metrics at all"]
    dictionary = {m["name"]: m for m in spec["metrics"]}
    found: list[str] = []
    for metric in dbt_metrics:
        name = metric["name"]
        entry = dictionary.get(name)
        if entry is None:
            if not _supporting(metric):
                found.append(f"{name}: not in metrics.yml and not marked supporting")
            continue
        if _text(metric.get("label")) != _text(entry["label"]):
            found.append(f"{name}: label {metric.get('label')!r} is not {entry['label']!r}")
        if _text(metric.get("description")) != _text(entry["definition"]):
            found.append(f"{name}: dbt description differs from the definition in metrics.yml")
    defined = {m["name"] for m in dbt_metrics}
    for name, entry in dictionary.items():
        reason = _text(entry.get("semantic_layer_gap"))
        if name not in defined and not reason:
            found.append(
                f"{name}: not defined in dbt, and metrics.yml gives no semantic_layer_gap reason"
            )
        if name in defined and reason:
            found.append(f"{name}: dbt defines it now; remove its semantic_layer_gap reason")
    return found


def coverage(
    spec: dict[str, Any], dbt_metrics: list[dict[str, Any]]
) -> tuple[list[str], list[str]]:
    """(dictionary metrics dbt does not define, dbt metrics outside the dictionary)."""
    dictionary = [m["name"] for m in spec["metrics"]]
    defined = {m["name"] for m in dbt_metrics}
    undefined = [n for n in dictionary if n not in defined]
    return undefined, sorted(defined - set(dictionary))


def main() -> int:
    if not MANIFEST_PATH.exists():
        print(f"Missing {MANIFEST_PATH.relative_to(ROOT)}. Run: make dbt-parse")
        return 1
    spec = yaml.safe_load(METRICS_PATH.read_text(encoding="utf-8"))
    dbt_metrics = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))["metrics"]
    found = problems(spec, dbt_metrics)
    undefined, supporting = coverage(spec, dbt_metrics)
    for line in found:
        print(f"FAIL  {line}")
    print(
        f"Not defined in dbt, each with a written reason ({len(undefined)}): "
        f"{', '.join(undefined) or 'none'}"
    )
    print(f"Supporting dbt metrics ({len(supporting)}): {', '.join(supporting) or 'none'}")
    if found:
        return 1
    print(f"PASS  {len(dbt_metrics)} dbt metrics agree with the dictionary")
    return 0


if __name__ == "__main__":
    sys.exit(main())

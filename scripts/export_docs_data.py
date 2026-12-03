"""Data behind the Docs page, generated from the project's own sources (rule 3).

    uv run python scripts/export_docs_data.py          # write the generated file
    uv run python scripts/export_docs_data.py --check  # fail if the committed file is stale

Sources, and nothing hand-written:
  contract/schema_contract.yml   staging tables, columns, keys, allowed values, foreign keys
  dbt/target/manifest.json       models, columns, types and descriptions (from the dbt YAML),
                                 lineage, relationship tests, semantic models (`make dbt-parse`;
                                 needs no database)
  metrics/metrics.yml            the metric dictionary (the semantic layer's written definitions)

The output holds no figures from the data: names, definitions and structure only, so there is
nothing for the accuracy test to recalculate. Joins are only what the sources declare (foreign
keys in the contract, relationship tests and entities in dbt); none are inferred.

Completeness is enforced: every mart and intermediate column must be described in the dbt YAML,
and with `--check` the YAML must match the real database (`dbt/target/catalog.json`, written by
`make dbt-docs` from the local synthetic database): same columns, same types.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "src" / "docs" / "docs.generated.ts"
MANIFEST = ROOT / "dbt" / "target" / "manifest.json"
CATALOG = ROOT / "dbt" / "target" / "catalog.json"

SOURCE_LABEL = {"crm": "CRM", "billing": "Billing", "ledger": "Ledger", "rates": "Rates"}


def ref_name(expr: str) -> str:
    """ref('dim_accounts') -> dim_accounts"""
    return expr.split("'")[1] if "'" in expr else expr


def columns_of(model: dict) -> list[dict]:
    """Every column as the dbt YAML documents it: type, description, entity and dimension."""
    out = []
    for col in model["columns"].values():
        entity = col.get("entity") or {}
        out.append(
            {
                "name": col["name"],
                "type": col.get("data_type"),
                "nullable": None,
                "description": (col.get("description") or "").strip(),
                "allowedValues": None,
                "pattern": None,
                "key": entity.get("type"),
                "entity": entity.get("name"),
                "role": (col.get("dimension") or {}).get("type"),
                "granularity": col.get("granularity"),
            }
        )
    return out


def verify(nodes: dict[str, dict], against_db: bool) -> None:
    """Every column described; with a catalog, the YAML equals the database (--check)."""
    problems = []
    for name, node in nodes.items():
        if node["layer"] == "staging":
            continue
        for c in node["columns"]:
            if not c["description"]:
                problems.append(f"{name}.{c['name']} has no description")
            if not c["type"]:
                problems.append(f"{name}.{c['name']} has no data_type")
    if against_db:
        if not CATALOG.exists():
            sys.exit("dbt/target/catalog.json is missing: run `make dbt-docs` first.")
        catalog = {
            k.split(".")[-1]: {c["name"]: c["type"] for c in v["columns"].values()}
            for k, v in json.loads(CATALOG.read_text("utf-8"))["nodes"].items()
        }
        for name, node in nodes.items():
            if node["layer"] == "staging" or name not in catalog:
                continue
            documented = {c["name"]: c["type"] for c in node["columns"]}
            for col in sorted(catalog[name].keys() - documented.keys()):
                problems.append(f"{name}.{col} is in the database but not documented")
            for col in sorted(documented.keys() - catalog[name].keys()):
                problems.append(f"{name}.{col} is documented but not in the database")
            for col in sorted(documented.keys() & catalog[name].keys()):
                if documented[col] != catalog[name][col]:
                    problems.append(
                        f"{name}.{col}: documented as {documented[col]}, "
                        f"database has {catalog[name][col]}"
                    )
    if problems:
        sys.exit("The dbt YAML and the database disagree:\n  " + "\n  ".join(problems))


_AGG = {
    "average": "avg",
    "sum": "sum",
    "median": "median",
    "min": "min",
    "max": "max",
    "count": "count",
}


def _expression(metric: dict) -> str:
    """A dbt semantic-layer metric as a formula: sum(col), a / b, or its derived expression."""
    tp = metric["type_params"]
    if metric["type"] == "ratio":
        return f"{tp['numerator']['name']} / {tp['denominator']['name']}"
    if metric["type"] == "derived":
        return " ".join(tp["expr"].split())
    agg = tp["metric_aggregation_params"]["agg"]
    expr = " ".join(tp["expr"].split())
    if agg == "count_distinct":
        return f"count(distinct {expr})"
    return f"{_AGG.get(agg, agg)}({expr})"


def _formula(name: str, dbt_metrics: dict[str, dict]) -> dict | None:
    """The formula for one metric, and the definitions of the metrics it is built from."""
    top = dbt_metrics.get(name)
    if top is None:
        return None
    parts: list[dict] = []
    seen = {name}

    def walk(m: dict) -> None:
        tp = m["type_params"]
        refs = (
            [tp["numerator"]["name"], tp["denominator"]["name"]]
            if m["type"] == "ratio"
            else [x["name"] for x in tp["metrics"]]
            if m["type"] == "derived"
            else []
        )
        for ref in refs:
            sub = dbt_metrics.get(ref)
            if sub is None or ref in seen:
                continue
            seen.add(ref)
            source = (sub["type_params"].get("metric_aggregation_params") or {}).get(
                "semantic_model"
            )
            parts.append({"name": ref, "expression": _expression(sub), "source": source})
            walk(sub)

    walk(top)
    return {"expression": _expression(top), "parts": parts}


def build(against_db: bool = False) -> dict:
    contract = yaml.safe_load((ROOT / "contract" / "schema_contract.yml").read_text("utf-8"))
    metrics_doc = yaml.safe_load((ROOT / "metrics" / "metrics.yml").read_text("utf-8"))
    if not MANIFEST.exists():
        sys.exit("dbt/target/manifest.json is missing: run `make dbt-parse` first.")
    manifest = json.loads(MANIFEST.read_text("utf-8"))

    models = {
        n["unique_id"]: n for n in manifest["nodes"].values() if n["resource_type"] == "model"
    }
    by_name = {n["name"]: n for n in models.values()}

    nodes: dict[str, dict] = {}
    joins: dict[tuple[str, str], dict] = {}

    def add_join(frm: str, frm_col: str, to: str, to_col: str, source: str) -> None:
        # One edge per table pair; the first source to declare it wins (contract, then dbt).
        key = (frm, to)
        if frm in nodes and to in nodes and key not in joins:
            joins[key] = {
                "from": frm,
                "fromColumn": frm_col,
                "to": to,
                "toColumn": to_col,
                "source": source,
            }

    # ── Staging: the contract is the source ─────────────────────────────────
    for t in contract["tables"]:
        pk = t.get("primary_key", [])
        fk_cols = {c for fk in t.get("foreign_keys", []) for c in fk["columns"]}
        nodes[t["name"]] = {
            "id": t["name"],
            "layer": "staging",
            "group": SOURCE_LABEL.get(t["source"], t["source"]),
            "description": t["description"].strip(),
            "grain": t.get("grain"),
            "primaryKey": pk,
            "optional": bool(t.get("optional", False)),
            "columns": [
                {
                    "name": c["name"],
                    "type": c["type"],
                    "nullable": c.get("nullable"),
                    "description": (c.get("description") or "").strip(),
                    "allowedValues": c.get("allowed_values"),
                    "pattern": c.get("pattern"),
                    "key": "primary"
                    if c["name"] in pk
                    else ("foreign" if c["name"] in fk_cols else None),
                }
                for c in t["columns"]
            ],
            "upstream": [],
        }

    for t in contract["tables"]:
        for fk in t.get("foreign_keys", []):
            ref = fk["references"]
            add_join(t["name"], fk["columns"][0], ref["table"], ref["columns"][0], "contract")

    # ── Intermediate and marts: the dbt manifest ────────────────────────────
    semantic = {s["name"]: s for s in manifest.get("semantic_models", {}).values()}
    for name, n in sorted(by_name.items()):
        path = n["path"]
        if path.startswith("intermediate"):
            layer = "intermediate"
        elif path.startswith("marts"):
            layer = "mart"
        else:
            continue
        sem = semantic.get(name)
        nodes[name] = {
            "id": name,
            "layer": layer,
            "group": "Dimension"
            if name.startswith("dim_")
            else "Fact"
            if name.startswith("fct_")
            else "Intermediate",
            "description": (n["description"] or "").strip(),
            "grain": None,
            "primaryKey": [],
            "optional": False,
            "columns": columns_of(n),
            "upstream": [],
            "semanticDimensions": [
                {"name": d["name"], "type": d["type"]} for d in (sem or {}).get("dimensions", [])
            ],
        }

    # lineage: what each model reads, from dbt's own dependency graph (staging reads a source
    # system, so it has no model upstream to draw)
    for n in models.values():
        node = nodes.get(n["name"])
        if node is None or node["layer"] == "staging":
            continue
        node["upstream"] = sorted(
            models[u]["name"]
            for u in n["depends_on"]["nodes"]
            if u in models and models[u]["name"] in nodes
        )

    # joins declared in dbt: relationship tests, then shared semantic entities
    for n in manifest["nodes"].values():
        meta = n.get("test_metadata") or {}
        if n["resource_type"] != "test" or meta.get("name") != "relationships":
            continue
        kw = meta["kwargs"]
        add_join(
            n["attached_node"].split(".")[-1],
            n["column_name"],
            ref_name(kw["to"]),
            kw["field"],
            "dbt test",
        )
    primary = {
        c["entity"]: (name, c["name"])
        for name, node in nodes.items()
        if node["layer"] == "mart"
        for c in node["columns"]
        if c.get("key") == "primary"
    }
    for name, node in sorted(nodes.items()):
        if node["layer"] != "mart":
            continue
        for c in node["columns"]:
            if c.get("key") == "foreign" and c["entity"] in primary:
                to, to_col = primary[c["entity"]]
                add_join(name, c["name"], to, to_col, "semantic entity")

    # ── Metrics: the written dictionary, and which mart each one reads ──────
    dbt_metrics = {m["name"]: m for m in manifest.get("metrics", {}).values()}
    metrics = [
        {
            "name": m["name"],
            "label": m["label"],
            "definition": " ".join(m["definition"].split()),
            "grain": m["grain"],
            "unit": m["unit"],
            "mart": m["mart"],
            "column": m["column"],
            "owner": m["owner"],
            "page": m["page"],
            "formula": _formula(m["name"], dbt_metrics),
            # why a metric is not in the dbt semantic layer (None when it is)
            "semanticGap": " ".join(m["semantic_layer_gap"].split())
            if m.get("semantic_layer_gap")
            else None,
            # an unquoted "Label: text" entry parses as a one-key mapping; show it as written
            "edgeCases": [
                e if isinstance(e, str) else "; ".join(f"{k}: {v}" for k, v in e.items())
                for e in m.get("edge_cases", [])
            ],
        }
        for m in metrics_doc["metrics"]
    ]
    # the dashboard's pages, in navigation order, read from the app so the names cannot drift
    app = (ROOT / "web" / "src" / "App.tsx").read_text("utf-8")
    nav = re.findall(r'label: "([^"]+)"', app)
    stray = sorted({m["page"] for m in metrics if m["page"] not in nav})
    if stray:
        sys.exit(f"metrics.yml gives pages the dashboard does not have: {stray}; known: {nav}")
    metric_pages = [p for p in nav if any(m["page"] == p for m in metrics)]
    unknown = sorted({m["mart"] for m in metrics if m["mart"] not in nodes})
    if unknown:
        sys.exit(f"metrics.yml names marts the manifest does not have: {unknown}")
    for node in nodes.values():
        node["metrics"] = [m["name"] for m in metrics if m["mart"] == node["id"]]

    verify(nodes, against_db)
    order = {"staging": 0, "intermediate": 1, "mart": 2}
    return {
        "contractVersion": contract["contract_version"],
        "conventions": contract["conventions"],
        "nodes": sorted(nodes.values(), key=lambda n: (order[n["layer"]], n["group"], n["id"])),
        "joins": sorted(joins.values(), key=lambda j: (j["from"], j["to"])),
        "metrics": metrics,
        "metricPages": metric_pages,
    }


def render(against_db: bool = False) -> str:
    return (
        "// GENERATED by scripts/export_docs_data.py from contract/schema_contract.yml,\n"
        "// dbt/target/manifest.json and metrics/metrics.yml.\n"
        "// Do not edit by hand (rule 3): change those and regenerate (make docs-data).\n\n"
        'import type { DocsData } from "./types";\n\n'
        "export const docsData: DocsData = "
        f"{json.dumps(build(against_db), indent=2, ensure_ascii=False)};\n"
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    text = render(against_db=args.check)
    if args.check:
        if not OUT.exists() or OUT.read_text("utf-8") != text:
            sys.exit(f"{OUT.relative_to(ROOT)} is stale: run `make docs-data` and commit it.")
        print("docs data is up to date")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, "utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

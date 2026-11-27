"""Gate 7B: target editing through the running dashboard server. Aggregates and names only.

    uv run python scripts/dashboard_checks.py serve -- uv run python scripts/targets_check.py

Edits one rep and their team in the current quarter, checks that attainment moves as defined,
that bad input is refused and writes nothing, and that removing the edit restores the seeded
target. Any edit that was already there is put back.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from typing import Any

from golden_check import connect, dashboard_url

QUARTER = "2026-10-01"
ROW_SQL = """
select t.rep_id, t.team, t.baseline_usd, t.target_usd, t.seeded_target_usd, r.attainment,
    r.seeded_attainment, r.won_usd
from analytics.fct_sales_targets as t
inner join analytics.fct_rep_quarter as r
    on t.rep_id = r.rep_id and t.quarter_start = r.quarter_start
where t.quarter_start = %(quarter)s and r.won_usd > 0
order by t.rep_id
limit 1
"""


def put(body: Any) -> int:
    request = urllib.request.Request(
        f"{dashboard_url()}/api/targets",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
        method="PUT",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status
    except urllib.error.HTTPError as err:
        return err.code


def main() -> int:
    reader = connect()
    reader.autocommit = True
    writer = connect(
        os.environ.get("TARGET_WRITER_USER", "target_writer"),
        os.environ["TARGET_WRITER_PASSWORD"],
    )
    writer.autocommit = True
    failures: list[str] = []

    def row(cur) -> dict[str, Any]:
        cur.execute(ROW_SQL, {"quarter": QUARTER})
        return dict(zip([d.name for d in cur.description], cur.fetchone(), strict=True))

    def expect(what: str, ok: bool) -> None:
        print(f"{'PASS' if ok else 'FAIL'}  {what}")
        if not ok:
            failures.append(what)

    with reader.cursor() as read, writer.cursor() as write:
        first = row(read)
        subjects = (first["rep_id"], first["team"])
        # Every quarter: a setting made earlier carries into this one.
        where = "subject_id in %s"
        write.execute(f"select * from app.sales_targets where {where}", (subjects,))
        kept = write.fetchall()
        try:
            write.execute(f"delete from app.sales_targets where {where}", (subjects,))
            seeded = row(read)
            expect(
                "with no edit, the target is the seeded one",
                seeded["target_usd"] == seeded["seeded_target_usd"],
            )

            rep = {"scope": "rep", "subject_id": seeded["rep_id"], "quarter_start": QUARTER}
            team = {"scope": "team", "subject_id": seeded["team"], "quarter_start": QUARTER}
            adjustment = float(seeded["target_usd"] - seeded["baseline_usd"]) + 50000
            expect("a rep edit is accepted", put({**rep, "adjustment_usd": adjustment}) == 200)
            after = row(read)
            expect(
                "the edit raises the target by 50,000",
                after["target_usd"] - seeded["target_usd"] == 50000,
            )
            expect(
                "attainment follows the new target",
                abs(after["attainment"] - after["won_usd"] / after["target_usd"]) < 1e-9
                and after["attainment"] < seeded["attainment"],
            )
            expect(
                "seeded attainment is unmoved",
                after["seeded_attainment"] == seeded["seeded_attainment"],
            )

            amount = float(seeded["baseline_usd"]) + 10000
            expect("a team baseline is accepted", put({**team, "baseline_usd": amount}) == 200)
            moved = row(read)
            expect(
                "every adjustment moves with the baseline",
                moved["target_usd"] - after["target_usd"] == 10000,
            )

            read.execute(
                "select count(*), coalesce(sum(adjustment_usd), 0), "
                "coalesce(sum(baseline_usd), 0) from analytics.fct_sales_targets "
                "where is_edited"
            )
            before = read.fetchone()
            refused = [
                {**rep, "adjustment_usd": "10"},
                {**rep, "adjustment_usd": 2e9},
                {**rep, "quarter_start": "2026-11-01", "adjustment_usd": 1},
                {**rep, "quarter_start": "2030-01-01", "adjustment_usd": 1},
                {**rep, "subject_id": "99999999", "adjustment_usd": 1},
                {**team, "baseline_usd": -1},
                {**team, "growth_pct": 0.1, "baseline_usd": 1},
            ]
            expect("invalid input is refused with 400", all(put(b) == 400 for b in refused))
            read.execute(
                "select count(*), coalesce(sum(adjustment_usd), 0), "
                "coalesce(sum(baseline_usd), 0) from analytics.fct_sales_targets "
                "where is_edited"
            )
            expect("refused input changes nothing", read.fetchone() == before)

            earlier = {**rep, "quarter_start": "2026-07-01"}
            expect("edits can be removed", put(rep) == 200 and put(team) == 200)
            expect(
                "an earlier quarter's setting is accepted",
                put({**earlier, "adjustment_usd": adjustment}) == 200,
            )
            expect(
                "it carries into later quarters",
                row(read)["target_usd"] - seeded["target_usd"] == 50000,
            )
            expect("it can be removed", put(earlier) == 200)
            expect(
                "removal restores the seeded target",
                row(read)["target_usd"] == seeded["seeded_target_usd"],
            )
        finally:
            write.execute(f"delete from app.sales_targets where {where}", (subjects,))
            for values in kept:
                marks = ", ".join(["%s"] * len(values))
                write.execute(f"insert into app.sales_targets values ({marks})", values)
    reader.close()
    writer.close()
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

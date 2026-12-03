import { describe, expect, it } from "vitest";
import {
  search,
  sortRows,
  sourceRows,
  stageRows,
  viewsFor,
  type StageRow,
} from "./funnelDeals";

const lead = (
  lead_id: string,
  stage_reached: number,
  outcome: string | null,
  over: Record<string, unknown> = {},
) => ({
  lead_id,
  account_id: lead_id,
  account_name: `Company ${lead_id}`,
  rep_name: "Ada Okafor",
  amount_usd: stage_reached ? 1000 : null,
  created_date: "2026-01-05",
  stage_reached,
  outcome,
  discovery_date: stage_reached >= 1 ? "2026-02-01" : null,
  qualified_date: stage_reached >= 2 ? "2026-03-01" : null,
  proposal_date: stage_reached >= 3 ? "2026-04-01" : null,
  negotiation_date: stage_reached >= 4 ? "2026-05-01" : null,
  won_date: stage_reached >= 5 ? "2026-06-01" : null,
  ...over,
});
const rows = [
  lead("none", 0, null),
  lead("lostQ", 2, "lost"),
  lead("openQ", 2, "open"),
  lead("beyond", 4, "lost"),
  lead("won", 5, "won"),
];
const ids = (r: StageRow[]) => r.map((x) => x.id);

describe("who is listed for a stage", () => {
  it("dropped off: lost at that stage, as the card counts them", () => {
    expect(ids(stageRows(rows, 2, "dropped"))).toEqual(["lostQ"]);
  });

  it("still open: sitting at that stage", () => {
    expect(ids(stageRows(rows, 2, "open"))).toEqual(["openQ"]);
  });

  it("all that reached it, with where each ended up", () => {
    const got = stageRows(rows, 2, "reached");
    expect(ids(got)).toEqual(["lostQ", "openQ", "beyond", "won"]);
    expect(got.map((r) => r.status)).toEqual([
      "Lost",
      "Open",
      "Moved on",
      "Moved on",
    ]);
  });

  it("dates each by the day it entered that stage", () => {
    expect(stageRows(rows, 2, "reached")[2].entered).toBe("2026-03-01");
    expect(stageRows(rows, 5, "reached")[0]).toMatchObject({
      entered: "2026-06-01",
      status: "Not yet transacting",
    });
  });

  it("leads: those with no deal, dated by when they were created", () => {
    const none = stageRows(rows, 0, "dropped");
    expect(ids(none)).toEqual(["none"]);
    expect(none[0]).toMatchObject({
      entered: "2026-01-05",
      status: "No deal",
      amount: null,
    });
    const all = stageRows(rows, 0, "reached");
    expect(all).toHaveLength(5);
    expect(all[1].status).toBe("Became a deal");
  });

  it("offers only the lists that mean something at each stage", () => {
    expect(viewsFor(0).map((v) => v.label)).toEqual(["No deal", "All leads"]);
    expect(viewsFor(2).map((v) => v.label)).toEqual([
      "Dropped off",
      "Still open",
      "All that reached",
    ]);
    expect(viewsFor(5).map((v) => v.label)).toEqual([
      "Not yet transacting",
      "All won",
    ]);
    expect(viewsFor(6).map((v) => v.label)).toEqual(["Transacting"]);
  });

  it("transacting: won deals whose account has paid since, dated by that payment", () => {
    const paid = [
      ...rows,
      lead("paid", 5, "won", {
        is_activated: true,
        first_payment_date: "2026-06-20",
      }),
    ];
    expect(ids(stageRows(paid, 6, "reached"))).toEqual(["paid"]);
    expect(stageRows(paid, 6, "reached")[0]).toMatchObject({
      entered: "2026-06-20",
      status: "Transacting",
    });
    expect(ids(stageRows(paid, 5, "dropped"))).toEqual(["won"]);
    expect(ids(stageRows(paid, 5, "reached"))).toEqual(["won", "paid"]);
  });
});

describe("search and sorting", () => {
  const listed = stageRows(
    [
      lead("a", 1, "lost", {
        account_name: "Volta Markets",
        rep_name: "Kemi Lawal",
        amount_usd: 50,
        discovery_date: "2026-01-02",
      }),
      lead("b", 1, "lost", {
        account_name: "Ivory Freight",
        amount_usd: 900,
        discovery_date: "2026-03-09",
      }),
      lead("c", 1, "lost", {
        account_name: "Nile Imports",
        amount_usd: null,
        discovery_date: null,
      }),
    ],
    1,
    "dropped",
  );

  it("finds a company or an owner, whatever the case", () => {
    expect(ids(search(listed, "volta"))).toEqual(["a"]);
    expect(ids(search(listed, "KEMI"))).toEqual(["a"]);
    expect(ids(search(listed, "  "))).toHaveLength(3);
    expect(search(listed, "zzz")).toEqual([]);
  });

  it("sorts by any column, either way, with blanks last", () => {
    expect(ids(sortRows(listed, "entered", "desc"))).toEqual(["b", "a", "c"]);
    expect(ids(sortRows(listed, "entered", "asc"))).toEqual(["a", "b", "c"]);
    expect(ids(sortRows(listed, "amount", "desc"))).toEqual(["b", "a", "c"]);
    expect(ids(sortRows(listed, "company", "asc"))).toEqual(["b", "c", "a"]);
  });
});

describe("the deals behind part of the source chart", () => {
  const deal = (
    opportunity_id: string,
    lead_source: string | null,
    outcome: string,
    over: Record<string, unknown> = {},
  ) => ({
    opportunity_id,
    account_id: "1",
    account_name: `Company ${opportunity_id}`,
    owner_name: "Ada Okafor",
    segment: "smb",
    lead_source,
    rep_name: "Ada Okafor",
    rep_team: "smb",
    industry: null,
    amount_usd: 100,
    stage: outcome === "open" ? "proposal" : outcome,
    outcome,
    entered_date: "2026-02-01",
    ...over,
  });
  const deals = [
    deal("a", "partner", "won"),
    deal("b", "partner", "lost"),
    deal("c", "inbound", "won"),
    deal("d", null, "open"),
  ];

  it("lists one outcome across every source", () => {
    expect(ids(sourceRows(deals, "lead_source", undefined, "won"))).toEqual([
      "a",
      "c",
    ]);
  });

  it("lists one source, all outcomes or one", () => {
    expect(ids(sourceRows(deals, "lead_source", "partner", "all"))).toEqual([
      "a",
      "b",
    ]);
    expect(ids(sourceRows(deals, "lead_source", "partner", "lost"))).toEqual([
      "b",
    ]);
  });

  it("reads a missing value as unknown, as the chart does", () => {
    expect(ids(sourceRows(deals, "industry", "unknown", "open"))).toEqual([
      "d",
    ]);
    expect(ids(sourceRows(deals, "lead_source", "unknown", "all"))).toEqual([
      "d",
    ]);
  });

  it("gives each deal its stage, the day it got there and its outcome", () => {
    expect(sourceRows(deals, "lead_source", "unknown", "all")[0]).toMatchObject(
      {
        stage: "Proposal",
        entered: "2026-02-01",
        status: "Open",
      },
    );
  });
  it("splits won by whether the account has transacted since", () => {
    const paid = [
      ...deals,
      deal("e", "partner", "won", { is_activated: true }),
    ];
    expect(ids(sourceRows(paid, "lead_source", undefined, "paying"))).toEqual([
      "e",
    ]);
    expect(
      ids(sourceRows(paid, "lead_source", "partner", "not_paying")),
    ).toEqual(["a"]);
    expect(ids(sourceRows(paid, "lead_source", "partner", "won"))).toEqual([
      "a",
      "e",
    ]);
    expect(sourceRows(paid, "lead_source", "partner", "won")[1]!.status).toBe(
      "Won · transacting",
    );
  });
});

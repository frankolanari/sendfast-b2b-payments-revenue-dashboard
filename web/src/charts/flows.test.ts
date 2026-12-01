import { describe, expect, it } from "vitest";
import { buildOutcomeFlow, FADED, isolateFlow } from "./flows";

const group = (
  label: string,
  won: number,
  still_open: number,
  lost: number,
) => ({
  label,
  color: `color-${label}`,
  won,
  still_open,
  lost,
  won_usd: won * 10,
  open_usd: still_open * 10,
  lost_usd: lost * 10,
});
const flow = buildOutcomeFlow([
  group("Partner", 23, 11, 30),
  group("Inbound", 4, 0, 0),
  group("Outbound", 0, 0, 0),
]);
const named = (n: string) => flow.nodes.findIndex((x) => x.name === n);
const sum = (pred: (l: (typeof flow.links)[number]) => boolean) =>
  flow.links.filter(pred).reduce((a, l) => a + l.value, 0);

describe("buildOutcomeFlow", () => {
  it("each group's band equals its deals, with their value", () => {
    expect(sum((l) => l.source === named("Partner"))).toBe(64);
    expect(
      flow.links.find(
        (l) => l.source === named("Partner") && l.target === named("Lost"),
      )?.amount,
    ).toBe(300);
  });
  it("outcome totals add up across groups", () => {
    expect(sum((l) => l.target === named("Won"))).toBe(27);
  });
  it("leaves out empty groups; bands keep the group colour", () => {
    expect(named("Outbound")).toBe(-1);
    expect(flow.nodes.map((n) => n.name)).toEqual([
      "Partner",
      "Inbound",
      "Won",
      "Still open",
      "Lost",
    ]);
    expect(
      flow.links.every((l) => l.color === `color-${flow.nodes[l.source].name}`),
    ).toBe(true);
  });
});

describe("isolating part of the flow", () => {
  const lit = (f: typeof flow) =>
    f.links
      .filter((l) => l.color !== FADED)
      .map((l) => `${f.nodes[l.source]!.name}>${f.nodes[l.target]!.name}`);
  const faded = (f: typeof flow) =>
    f.nodes.filter((n) => n.color === FADED).map((n) => n.name);

  it("shows everything when nothing is picked", () => {
    expect(isolateFlow(flow, {})).toEqual(flow);
  });

  it("one source: its flows to every outcome", () => {
    const got = isolateFlow(flow, { source: "Inbound" });
    expect(lit(got)).toEqual(["Inbound>Won"]);
    expect(faded(got)).toEqual(["Partner", "Still open", "Lost"]);
  });

  it("one outcome: where it comes from, in each source's colour", () => {
    const got = isolateFlow(flow, { target: "Won" });
    expect(lit(got)).toEqual(["Partner>Won", "Inbound>Won"]);
    expect(faded(got)).toEqual(["Still open", "Lost"]);
    expect(got.links[0]!.color).toBe("color-Partner");
  });

  it("one source and one outcome: that band only", () => {
    const got = isolateFlow(flow, { source: "Partner", target: "Lost" });
    expect(lit(got)).toEqual(["Partner>Lost"]);
    expect(faded(got)).toEqual(["Inbound", "Won", "Still open"]);
  });
});

describe("won, then transacting or not yet (owner, 2026-12-01)", () => {
  const paid = (label: string, won: number, paying: number) => ({
    ...group(label, won, 1, 1),
    paying,
    not_paying: won - paying,
    paying_usd: paying * 10,
    not_paying_usd: (won - paying) * 10,
  });
  const f = buildOutcomeFlow([paid("Partner", 5, 4), paid("Inbound", 3, 3)]);
  const at = (n: string) => f.nodes.findIndex((x) => x.name === n);
  const into = (n: string) =>
    f.links.filter((l) => l.target === at(n)).reduce((a, l) => a + l.value, 0);
  const lit = (g: typeof f) =>
    g.links
      .filter((l) => l.color !== FADED)
      .map(
        (l) =>
          `${l.group ?? g.nodes[l.source]!.name}:${g.nodes[l.source]!.name}>${g.nodes[l.target]!.name}`,
      );

  it("won flows on into transacting and not yet transacting, adding up to won", () => {
    expect(f.nodes.map((n) => n.name)).toEqual([
      "Partner",
      "Inbound",
      "Won",
      "Still open",
      "Lost",
      "Transacting",
      "Not yet transacting",
    ]);
    expect(into("Transacting") + into("Not yet transacting")).toBe(into("Won"));
    expect(into("Not yet transacting")).toBe(1);
  });
  it("each source keeps its own band after won, in its colour", () => {
    const bands = f.links.filter((l) => l.source === at("Won"));
    expect(bands.map((l) => [l.group, l.color, l.value])).toEqual([
      ["Partner", "color-Partner", 4],
      ["Partner", "color-Partner", 1],
      ["Inbound", "color-Inbound", 3],
    ]);
  });
  it("picking a source follows it past won", () => {
    expect(lit(isolateFlow(f, { source: "Inbound" }))).toEqual([
      "Inbound:Inbound>Won",
      "Inbound:Inbound>Still open",
      "Inbound:Inbound>Lost",
      "Inbound:Won>Transacting",
    ]);
  });
  it("picking transacting shows where it comes from, with won kept readable", () => {
    const got = isolateFlow(f, { target: "Transacting" });
    expect(lit(got)).toEqual([
      "Partner:Won>Transacting",
      "Inbound:Won>Transacting",
    ]);
    expect(got.nodes[at("Won")]!.color).not.toBe(FADED);
    expect(got.nodes[at("Not yet transacting")]!.color).toBe(FADED);
  });
});

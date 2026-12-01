import { describe, expect, it } from "vitest";
import {
  chanceText,
  compositionHeadline,
  compositionNotes,
  partWorking,
  coverageHeadline,
  coverageNote,
  openPipelineNote,
  rateWorking,
  stageBars,
  stageHeadline,
  stageNote,
  trendHeadline,
} from "./overview";

describe("fixed-form headlines", () => {
  it("trend: the latest won, forecast and target", () => {
    expect(
      trendHeadline([
        { actual_usd: 100000, forecast_usd: 100000, target_usd: 50000 },
        { actual_usd: null, forecast_usd: 400000, target_usd: 300000 },
      ]),
    ).toBe("Won $100K · Weighted forecast $400K · Target $300K");
  });
  it("trend: leaves out what doesn't exist", () => {
    expect(
      trendHeadline([
        { actual_usd: 100000, forecast_usd: null, target_usd: null },
      ]),
    ).toBe("Won $100K");
    expect(trendHeadline([])).toBe("No days in this period");
  });
  it("composition: secured against open", () => {
    expect(
      compositionHeadline([
        { part: "won", share: 0.093, value_usd: 1, forecast_usd: 4000000 },
        { part: "proposal", share: 0.907, value_usd: 1 },
      ]),
    ).toBe("Closed won 9% · open deals 91% of $4M weighted forecast");
    expect(
      compositionHeadline([{ part: "won", share: null, forecast_usd: 0 }]),
    ).toBe("Nothing won or expected in this period");
  });
  it("coverage and stages", () => {
    expect(coverageHeadline({ coverage: 2.756, remaining_usd: 2452400 })).toBe(
      "2.8× what is left to win",
    );
    expect(coverageHeadline({ is_target_met: true })).toBe("Target met");
    expect(coverageHeadline({ remaining_usd: null })).toBe("No target");
    expect(stageHeadline({ all_open_usd: 6757900, all_deals: 76 })).toBe(
      "$6.8M open across 76 deals",
    );
  });
});

describe("open pipeline reads the same on both pages", () => {
  const stage = {
    stage: "discovery",
    deals: 128,
    open_usd: 13352200,
    all_deals: 128,
    all_open_usd: 13352200,
    past_due_deals: 13,
    past_due_usd: 902700,
    total_open_deals: 141,
    total_open_usd: 14254900,
  };
  const none = { ...stage, past_due_deals: 0, past_due_usd: 0 };
  it("gives the total and both of its parts", () => {
    expect(stageHeadline(stage)).toBe(
      "$14.3M open = $13.4M on time + $902.7K past close date",
    );
  });
  it("draws the past-close-date part as its own bar, after the stages", () => {
    expect(stageBars([stage]).map((r) => [r.stage, r.open_usd])).toEqual([
      ["discovery", 13352200],
      ["past_due", 902700],
    ]);
    expect(stageBars([stage])[1]).toMatchObject({
      deals: 13,
      weighted_usd: 0,
    });
    expect(stageBars([none])).toHaveLength(1);
    expect(stageBars([])).toEqual([]);
  });
  it("says what the chart counts", () => {
    expect(stageNote("all time")).toBe(
      "Open deals with a close date in the period (all time): on time by stage, then those past their close date.",
    );
  });
  it("states the past-close-date part under the Pipeline figure", () => {
    expect(
      openPipelineNote({ past_due_deals: 13, past_due_pipeline_usd: 902700 }),
    ).toBe(
      "Every open deal as of Oct 31, 2026 · $902.7K of it past its close date (13 deals)",
    );
    expect(
      openPipelineNote({ past_due_deals: 0, past_due_pipeline_usd: 0 }),
    ).toBe("Every open deal as of Oct 31, 2026 · none past its close date");
  });
  it("says what coverage leaves out", () => {
    expect(
      coverageNote({ overdue_deals: 13, overdue_usd: 902700 }, "all time"),
    ).toBe(
      "On-time open pipeline (close date in all time) against target less won. Not counted: $902.7K past its close date.",
    );
    expect(coverageNote({ overdue_deals: 0 }, "Q4 2026")).toBe(
      "On-time open pipeline (close date in Q4 2026) against target less won.",
    );
  });
});

describe("how the forecast composition adds up", () => {
  const negotiation = {
    part: "negotiation",
    deals: 29,
    amount_usd: 2930400,
    probability: 0.643836,
    rate_won_deals: 141,
    rate_closed_deals: 219,
    value_usd: 1886695.89,
    no_amount_deals: 0,
    past_due_deals: 13,
    past_due_usd: 902700,
    all_deals: 86,
    all_amount_usd: 7130500,
    forecast_usd: 3994811.4,
  };
  const won = {
    ...negotiation,
    part: "won",
    deals: 10,
    amount_usd: 372600,
    value_usd: 372600,
    probability: 1,
    rate_won_deals: null,
    rate_closed_deals: null,
    no_amount_deals: 1,
  };
  it("gives each part's chance of winning with the deals behind it", () => {
    expect(chanceText(negotiation)).toBe("64.4% (141 of 219)");
    expect(chanceText(won)).toBe("100% (already won)");
    expect(
      chanceText({ ...negotiation, probability: null, rate_closed_deals: 0 }),
    ).toBe("No closed deals to measure");
  });
  it("writes out the sum behind a part", () => {
    expect(partWorking(negotiation, "negotiation")).toBe(
      "29 deals · $2,930,400 × 64.4% (141 of 219) = $1,886,696",
    );
    expect(partWorking(won, "won")).toBe(
      "10 deals · $372,600 won, counted in full",
    );
    expect(partWorking(negotiation, "all")).toBe(
      "86 deals · $7,130,500 of deal value, counted as $3,994,811",
    );
  });
  it("explains the rule and names what is left out", () => {
    expect(compositionNotes([won, negotiation])).toEqual([
      "Counted in forecast = deal value × chance of winning. Won deals count in full.",
      "Chance of winning: of the deals that reached a stage and closed in the 12 months to Oct 31, 2026, the share won. Each stage has one rate for the whole company: filters, deal size and age don't change it.",
      "Not counted: 13 open deals past their close date, worth $902.7K.",
      "1 deal has no amount and counts as $0.",
    ]);
    expect(
      compositionNotes([
        { ...negotiation, past_due_deals: 0, no_amount_deals: 0 },
      ]),
    ).toHaveLength(2);
    expect(compositionNotes([])).toEqual([]);
  });
});

describe("coverage against what is needed, and the sum behind a rate", () => {
  const row = {
    coverage: 2.867,
    remaining_usd: 2357400,
    coverage_needed: 3.021,
    win_rate_12m: 0.331,
    closed_12m: 426,
  };
  it("puts the needed multiple beside the actual one", () => {
    expect(coverageHeadline(row)).toBe(
      "2.9× what is left to win · 3.0× needed",
    );
    expect(coverageHeadline({ ...row, closed_12m: 4 })).toBe(
      "2.9× what is left to win",
    );
  });
  it("says where the needed multiple comes from", () => {
    expect(coverageNote(row, "Q4 2026")).toBe(
      "On-time open pipeline (close date in Q4 2026) against target less won. Needed = 1 ÷ win rate: 33.1% of 426 deals closed in the 12 months to Oct 31, 2026.",
    );
  });
  it("writes out a stage's chance of winning", () => {
    expect(
      rateWorking({
        part: "negotiation",
        probability: 0.643836,
        rate_won_deals: 141,
        rate_lost_deals: 78,
        rate_closed_deals: 219,
      }),
    ).toBe("141 won ÷ 219 closed (141 won + 78 lost) = 64.4%");
  });
});

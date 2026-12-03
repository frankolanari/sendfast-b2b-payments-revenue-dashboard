/** Labelled figures in place of written findings (owner, 2026-11-30), with the fairness rules. */
import { describe, expect, it } from "vitest";
import {
  accountFigures,
  activationFigures,
  dealCountFigures,
  healthScoreFigures,
  timelineFigures,
  totalFigures,
  ageingFigures,
  bridgeFigures,
  cohortFigures,
  firstYearFigures,
  flowFigures,
  trendFigures,
  atRiskFigures,
  concentrationFigures,
  corridorFigures,
  disputeFigures,
  healthFigures,
  railFigures,
  riskByRepFigures,
  biggestLeak,
  byMonthFigures,
  closeMonthFigures,
  funnelFigures,
  movementFigures,
  outcomeFigures,
  repPipelineFigures,
  repsBelowFigures,
  slippageFigures,
  stageDaysFigures,
  topPerformer,
  velocityFigures,
} from "./figures";

const text = (f: { figures: { label: string; value: string }[] }) =>
  f.figures.map((x) => `${x.label}: ${x.value}`).join(" | ");

describe("reps forecast below target", () => {
  it("counts them against the reps who have a target", () => {
    const rows = [{ reps_below: 6, reps_with_target: 11 }];
    expect(text(repsBelowFigures(rows))).toBe(
      "Forecast below target: 6 of 11 reps",
    );
  });

  it("says so when no rep is below", () => {
    expect(text(repsBelowFigures([]))).toBe("Forecast below target: no rep");
  });
});

describe("open pipeline by rep", () => {
  const row = (name: string, share: number) => ({
    owner_id: name,
    rep_name: name,
    open_pipeline_usd: 1000,
    past_due_share: share,
  });

  it("names the largest past-due share and highlights it from a tenth", () => {
    const got = repPipelineFigures([row("A", 0.05), row("B", 0.4)]);
    expect(text(got)).toBe("Largest past-due share: B 40%");
    expect(got.highlight?.rep_name).toBe("B");
  });

  it("does not highlight a small share", () => {
    const got = repPipelineFigures([row("A", 0.05), row("B", 0.02)]);
    expect(got.highlight).toBeUndefined();
  });

  it("says none when nothing is past due", () => {
    expect(text(repPipelineFigures([row("A", 0), row("B", 0)]))).toBe(
      "Past close date: none",
    );
  });

  it("gives one rep's own figures instead of comparing", () => {
    expect(text(repPipelineFigures([row("A", 0.4)]))).toBe(
      "Open: $1K | Past close date: 40%",
    );
  });

  it("has nothing to show without pipeline", () => {
    expect(repPipelineFigures([]).figures).toEqual([]);
  });
});

describe("sales velocity", () => {
  const total = { closed_deals: 50, velocity_usd_per_day: 4000 };
  const group = (label: string, v: number, closed = 20) => ({
    grp: label,
    label,
    closed_deals: closed,
    velocity_usd_per_day: v,
  });

  it("gives the total and the highest group that can be ranked", () => {
    const got = velocityFigures(
      total,
      [group("SMB", 100), group("Enterprise", 900), group("Mid", 5000, 3)],
      "segment",
    );
    expect(text(got)).toBe(
      "Won revenue per day: $4K | Highest segment: Enterprise $900",
    );
    expect(got.highlight?.grp).toBe("Enterprise");
  });

  it("never ranks the unknown group, or one group alone", () => {
    const got = velocityFigures(
      total,
      [group("unknown", 900), group("SMB", 100)],
      "segment",
    );
    expect(text(got)).toBe("Won revenue per day: $4K");
    expect(got.highlight).toBeUndefined();
  });

  it("says when too few deals closed to measure it", () => {
    expect(text(velocityFigures({ closed_deals: 3 }, [], "segment"))).toBe(
      "Too few closed deals to measure: under 10",
    );
  });
});

const step = (
  stage_rank: number,
  reached: number,
  open_here = 0,
  lost_here = 0,
  lost_here_usd = 0,
) => ({
  stage_rank,
  reached,
  open_here,
  lost_here,
  lost_here_usd,
  stage: ["lead", "discovery", "qualified", "proposal", "negotiation", "won"][
    stage_rank
  ],
});

describe("lead funnel", () => {
  const rows = [
    step(0, 1529),
    step(1, 438, 41, 52, 3_660_600),
    step(2, 345, 30, 59, 5_475_500),
    step(3, 256, 33, 33, 1_716_400),
    step(4, 190, 37, 57, 5_741_800),
    step(5, 96),
  ];

  it("gives leads, wins and where the most value was lost", () => {
    const got = funnelFigures(rows);
    expect(text(got)).toBe(
      "Leads: 1,529 | Won: 96 | Most value lost at: Negotiation $5.7M",
    );
    expect(got.highlight?.stage).toBe("negotiation");
  });

  it("reports a young cohort as still open and flags no leak", () => {
    const young = [step(0, 100), step(1, 20, 18, 2, 100), step(5, 0)];
    const got = funnelFigures(young);
    expect(text(got)).toBe("Leads: 100 | Won: 0 | Deals still open: 18 of 20");
    expect(got.highlight).toBeUndefined();
  });

  it("adds how many won deals are transacting, when that step is there", () => {
    const got = funnelFigures([
      ...rows,
      { ...step(6, 82), stage: "activated" },
    ]);
    expect(text(got)).toBe(
      "Leads: 1,529 | Won: 96 | Transacting: 82 | Most value lost at: Negotiation $5.7M",
    );
  });

  it("does not rank tiny losses, and has nothing without leads", () => {
    expect(biggestLeak([step(1, 20, 0, 2, 100)])).toBeUndefined();
    expect(funnelFigures([step(0, 0)]).figures).toEqual([]);
  });
});

describe("pipeline ageing", () => {
  const young = {
    age_bucket: "0-30 days",
    open_usd: 9_000_000,
    past_due_usd: 0,
  };

  it("gives the old value and how much of it is past due", () => {
    const old = {
      age_bucket: "Over 90 days",
      open_usd: 5_250_000,
      past_due_usd: 727_900,
    };
    expect(text(ageingFigures([young, old]))).toBe(
      "Open over 90 days: $5.3M | Of that, past close date: $727.9K",
    );
  });

  it("says none when nothing is old", () => {
    expect(text(ageingFigures([young]))).toBe("Open over 90 days: none");
    expect(ageingFigures([]).figures).toEqual([]);
  });
});

describe("source performance", () => {
  const g = (
    grp: string,
    deals: number,
    won: number,
    won_usd = won * 1000,
    still_open = 0,
  ) => ({
    grp,
    label: grp,
    deals,
    won,
    won_usd,
    still_open,
    open_usd: still_open * 1000,
    lost: deals - won - still_open,
    lost_stage_rank: 4,
  });
  const rows = [
    g("Ada", 48, 20),
    g("Kemi", 73, 25, 2_000_000),
    g("James", 34, 2, 400_000, 20),
    g("unknown", 90, 60),
  ];
  const stages = ["Discovery", "Qualified", "Proposal", "Negotiation"];

  it("focuses the most deals won, never a missing CRM value", () => {
    expect(topPerformer(rows)?.grp).toBe("Kemi");
    expect(text(outcomeFigures(rows, undefined, stages))).toBe(
      "Most wins: Kemi 25 of 73 deals | Lost deals most often stopped at: Negotiation",
    );
  });

  it("describes the group the reader picked, and falls back when it isn't in view", () => {
    expect(text(outcomeFigures(rows, "James", stages))).toBe(
      "James: 2 of 34 deals won | Still open: $20K | Lost deals most often stopped at: Negotiation",
    );
    expect(outcomeFigures(rows, "Nobody", stages).highlight?.grp).toBe("Kemi");
  });

  it("describes one group alone without calling it the most", () => {
    const got = outcomeFigures([g("Partner", 5, 1, 10, 4)], undefined, stages);
    expect(text(got)).toBe("Partner: 1 of 5 deals won | Still open: $4K");
  });

  it("breaks ties on value and says it is a tie", () => {
    const got = outcomeFigures(
      [g("A", 20, 5, 10), g("B", 20, 5, 20)],
      undefined,
      stages,
    );
    expect(got.highlight?.grp).toBe("B");
    expect(got.figures[0].label).toBe("Tied for most wins");
  });

  it("says when nothing is won yet, and has nothing without deals", () => {
    const none = [g("A", 20, 0, 0, 20), g("B", 20, 0, 0, 20)];
    expect(text(outcomeFigures(none, undefined, stages))).toBe(
      "Deals won: none yet",
    );
    expect(outcomeFigures([], undefined, stages).figures).toEqual([]);
  });
});

describe("pipeline created by month", () => {
  const sources = ["inbound", "partner", "unknown"];

  it("names the largest known source", () => {
    const rows = [{ inbound: 100, partner: 900, unknown: 5000 }];
    expect(text(byMonthFigures(rows, sources))).toBe(
      "Largest source: Partner $900",
    );
  });

  it("gives one source its own figure, and nothing for no pipeline", () => {
    expect(text(byMonthFigures([{ partner: 12_617_700 }], sources))).toBe(
      "Partner: $12.6M",
    );
    expect(byMonthFigures([], sources).figures).toEqual([]);
  });
});

describe("time in stage", () => {
  const s = (stage: string, entries: number, d: number) => ({
    stage,
    stage_entries: entries,
    median_days_in_stage: d,
  });

  it("names the longest wait among stages with enough entries", () => {
    const got = stageDaysFigures([
      s("discovery", 50, 12),
      s("proposal", 40, 30),
      s("negotiation", 3, 90),
    ]);
    expect(text(got)).toBe("Longest median wait: Proposal 30 days");
    expect(got.highlight?.stage).toBe("proposal");
  });

  it("says when there are too few to compare", () => {
    expect(text(stageDaysFigures([s("discovery", 4, 12)]))).toBe(
      "Too few stage entries to compare: under 10",
    );
  });
});

describe("pipeline movement", () => {
  const m = (category: string, amount_usd: number) => ({
    category,
    amount_usd,
  });

  it("gives the start, the end and what was won", () => {
    expect(
      text(
        movementFigures([m("start", 5000), m("won", -2000), m("end", 4000)]),
      ),
    ).toBe("At quarter start: $5K | Now or at quarter end: $4K | Won: $2K");
  });

  it("has nothing for an empty quarter", () => {
    expect(movementFigures([m("start", 0), m("end", 0)]).figures).toEqual([]);
  });
});

describe("slippage", () => {
  const q = (
    quarter_start: string,
    due: number,
    slipped: number,
    is_complete = true,
  ) => ({
    quarter_start,
    due_deals: due,
    slipped_deals: slipped,
    slippage_rate: slipped / due,
    is_complete,
  });

  it("gives the last complete quarter", () => {
    const got = slippageFigures([
      q("2026-04-01", 20, 5),
      q("2026-07-01", 40, 10),
      q("2026-10-01", 30, 1, false),
    ]);
    expect(text(got)).toBe("Q3 2026 slipped: 25% of 40 deals");
  });

  it("shows counts, not a rate, for a small quarter", () => {
    expect(text(slippageFigures([q("2026-07-01", 4, 2)]))).toBe(
      "Q3 2026 slipped: 2 of 4 deals",
    );
  });

  it("marks a quarter still running", () => {
    expect(text(slippageFigures([q("2026-10-01", 30, 3, false)]))).toBe(
      "Q4 2026 slipped so far: 10% of 30 deals",
    );
  });
});

describe("open pipeline by close month", () => {
  it("names the largest month from the query's month total", () => {
    const rows = [
      { month: "2026-11-01", month_open_usd: 500 },
      { month: "2026-12-01", month_open_usd: 9000 },
    ];
    expect(text(closeMonthFigures(rows))).toBe(
      "Largest close month: Dec 2026 $9K",
    );
    expect(closeMonthFigures([]).figures).toEqual([]);
  });
});

describe("at-risk accounts", () => {
  const acct = (account_name: string, revenue_at_risk_usd: number) => ({
    account_name,
    revenue_at_risk_usd,
  });

  it("counts them and names the largest", () => {
    expect(text(atRiskFigures([acct("A", 22000), acct("B", 19000)]))).toBe(
      "Accounts: 2 | Largest: A $22K a month",
    );
  });

  it("gives one account alone, and says when there is none", () => {
    expect(text(atRiskFigures([acct("A", 500)]))).toBe(
      "Accounts: 1 | A: $500 a month",
    );
    expect(text(atRiskFigures([]))).toBe("Accounts: none");
  });
});

describe("health and rep ownership", () => {
  it("counts each status", () => {
    const rows = [
      { health_status: "healthy", accounts: 208 },
      { health_status: "watch", accounts: 48 },
      { health_status: "at_risk", accounts: 8 },
    ];
    expect(text(healthFigures(rows))).toBe(
      "Healthy: 208 | On watch: 48 | At risk: 8",
    );
    expect(healthFigures([]).figures).toEqual([]);
  });

  it("names the rep with the most at risk, highlighting only among several", () => {
    const j = { rep_name: "J", revenue_at_risk_usd: 89 };
    const got = riskByRepFigures([
      j,
      { rep_name: "B", revenue_at_risk_usd: 11 },
    ]);
    expect(text(got)).toBe("Most at risk: J $89");
    expect(got.highlight?.rep_name).toBe("J");
    expect(riskByRepFigures([j]).highlight).toBeUndefined();
    expect(riskByRepFigures([]).figures).toEqual([]);
  });
});

describe("corridor failures", () => {
  const m = (corridor: string, month: string, failure_rate: number) => ({
    corridor,
    month,
    failure_rate,
    transactions: 1000,
    failed: failure_rate * 1000,
  });
  const spike = [
    m("USD-NGN", "2026-01-01", 0.04),
    m("USD-NGN", "2026-02-01", 0.04),
    m("USD-NGN", "2026-03-01", 0.175),
  ];

  it("finds a spike against the corridor's own usual rate", () => {
    const got = corridorFigures(spike);
    expect(text(got)).toBe(
      "Spike: USD-NGN 17.5% in Mar 2026 | Its usual month: 4.0%",
    );
    expect(got.corridor).toBe("USD-NGN");
  });

  it("says when no corridor spiked, and when there are too few payments", () => {
    expect(text(corridorFigures(spike.slice(0, 2)))).toBe(
      "Spikes of twice the usual rate: none",
    );
    expect(text(corridorFigures([]))).toBe(
      "Too few payments to judge: under 100 a month",
    );
  });

  it("names the highest corridor and rail with enough payments", () => {
    const cell = (rail: string, rate: number, transactions = 1000) => ({
      corridor: "USD-NGN",
      rail,
      failure_rate: rate,
      transactions,
    });
    expect(text(railFigures([cell("swift", 0.055), cell("nip", 0.9, 5)]))).toBe(
      "Highest: USD-NGN on SWIFT 5.5%",
    );
    expect(text(railFigures([cell("nip", 0.9, 5)]))).toBe(
      "Too few payments to compare: under 100",
    );
  });
});

describe("concentration and disputes", () => {
  const first = { account_name: "J", share_of_net_revenue: 0.25 };

  it("gives the largest account and the top ten's share", () => {
    const got = concentrationFigures(
      [first, { account_name: "K", share_of_net_revenue: 0.05 }],
      0.5,
    );
    expect(text(got)).toBe("Largest account: J 25% | Top 10 together: 50%");
    expect(got.highlight?.account_name).toBe("J");
    expect(concentrationFigures([first], 1).highlight).toBeUndefined();
    expect(concentrationFigures([], null).figures).toEqual([]);
  });

  it("gives the peak month among months with enough payments", () => {
    const rows = [
      { month: "2026-01-01", dispute_return_rate: 0.0037, succeeded: 30000 },
      { month: "2026-02-01", dispute_return_rate: 0.5, succeeded: 20 },
    ];
    expect(text(disputeFigures(rows))).toBe("Peak month: Jan 2026 0.37%");
    expect(text(disputeFigures([rows[1]]))).toBe(
      "Too few payments to judge: under 100 a month",
    );
  });
});

describe("monthly net revenue", () => {
  const rows = [
    { month: "2025-11-01", total: 100 },
    { month: "2026-10-01", total: 150 },
  ];

  it("gives the first and last month", () => {
    expect(text(trendFigures(rows))).toBe("Nov 2025: $100 | Oct 2026: $150");
  });

  it("gives one month alone, and nothing without revenue", () => {
    expect(text(trendFigures([rows[0]]))).toBe("Nov 2025: $100");
    expect(trendFigures([]).figures).toEqual([]);
  });
});

describe("revenue bridge", () => {
  const labels = { new: "New", churn: "Churn" };

  it("gives the largest gain and the largest loss", () => {
    const rows = [
      { step: "start", amount_usd: 1000 },
      { step: "new", amount_usd: 500 },
      { step: "churn", amount_usd: -200 },
      { step: "end", amount_usd: 1300 },
    ];
    expect(text(bridgeFigures(rows, labels))).toBe(
      "Largest gain: New $500 | Largest loss: Churn $200",
    );
  });

  it("says when nothing was lost, and has nothing without moves", () => {
    const rows = [{ step: "new", amount_usd: 500 }];
    expect(text(bridgeFigures(rows, labels))).toBe(
      "Largest gain: New $500 | Largest loss: none",
    );
    expect(bridgeFigures([], labels).figures).toEqual([]);
  });
});

describe("cohort retention", () => {
  const q = (cohort_quarter: string, logo_retention: number, n = 29) => ({
    cohort_quarter,
    months_since_live: 12,
    cohort_accounts: n,
    logo_retention,
  });

  it("gives the lowest quarter at month 12 and highlights a clear gap", () => {
    const got = cohortFigures([
      q("2024Q4", 0.72),
      q("2025Q1", 0.31),
      q("2025Q2", 0.8),
      q("2025Q3", 0.47),
    ]);
    expect(text(got)).toBe("Lowest at month 12: 2025Q1 31%");
    expect(got.highlight?.cohort_quarter).toBe("2025Q1");
  });

  it("does not highlight a small gap", () => {
    const got = cohortFigures([q("2024Q4", 0.72), q("2025Q1", 0.7)]);
    expect(got.highlight).toBeUndefined();
  });

  it("never ranks small cohorts", () => {
    expect(text(cohortFigures([q("2025Q1", 0, 3)]))).toBe(
      "Too few accounts to compare cohorts: under 10 a quarter",
    );
  });
});

describe("churn by activation speed", () => {
  const speed = (
    activation_speed: string,
    accounts: number,
    churn_rate: number,
  ) => ({
    activation_speed,
    accounts,
    churn_rate,
  });

  it("gives both rates and highlights the clearly higher one", () => {
    const got = activationFigures([
      speed("slow", 40, 0.5),
      speed("fast", 60, 0.2),
    ]);
    expect(text(got)).toBe(
      "Slow starters churned: 50.0% of 40 | Fast starters churned: 20.0% of 60",
    );
    expect(got.highlight?.activation_speed).toBe("slow");
  });

  it("highlights neither when the rates are alike", () => {
    const got = activationFigures([
      speed("slow", 40, 0.21),
      speed("fast", 60, 0.2),
    ]);
    expect(got.highlight).toBeUndefined();
  });

  it("never compares small groups", () => {
    expect(
      text(activationFigures([speed("slow", 4, 1), speed("fast", 30, 0.1)])),
    ).toBe("Too few accounts to compare: under 10 each");
  });
});

describe("first-year revenue by lead source", () => {
  const key = "median_net_revenue_first_12m_usd";
  const src = (lead_source: string, accounts: number, v: number) => ({
    lead_source,
    accounts,
    [key]: v,
  });

  it("gives the highest median and highlights a clear lead", () => {
    const got = firstYearFigures([
      src("partner", 16, 55000),
      src("inbound", 30, 15000),
      src("paid", 20, 16000),
      src("unknown", 90, 99999),
    ]);
    expect(text(got)).toBe("Highest median: Partner $55K over 16 accounts");
    expect(got.highlight?.lead_source).toBe("partner");
  });

  it("describes one source without calling it the highest", () => {
    expect(text(firstYearFigures([src("partner", 16, 55239)]))).toBe(
      "Partner median: $55.2K over 16 accounts",
    );
  });

  it("never ranks small groups", () => {
    expect(
      text(firstYearFigures([src("partner", 2, 5), src("paid", 3, 9)])),
    ).toBe("Too few accounts to compare sources: under 10 each");
  });
});

describe("account 360", () => {
  it("says where the account stands", () => {
    expect(text(accountFigures({ health_status: "at_risk" }))).toBe(
      "Status: At risk",
    );
    expect(
      text(accountFigures({ churn_type: "silent", health_status: null })),
    ).toBe("Status: Churned (silent)");
    expect(text(accountFigures({}))).toBe("Status: Not yet live");
    expect(accountFigures(undefined).figures).toEqual([]);
  });

  it("gives the period total the query worked out", () => {
    const rows = [{ period_net_revenue_usd: 5000 }];
    expect(
      text(totalFigures(rows, "Net revenue", "period_net_revenue_usd")),
    ).toBe("Net revenue: $5K");
    expect(
      totalFigures([], "Net revenue", "period_net_revenue_usd").figures,
    ).toEqual([]);
  });

  it("gives the latest health score and its failure rate", () => {
    const rows = [
      { month: "2026-09-01", health_score: 90, failure_rate: 0.01 },
      { month: "2026-10-01", health_score: 75, failure_rate: 0.05 },
    ];
    expect(text(healthScoreFigures(rows))).toBe(
      "Oct 2026: 75 of 100 | Payments failing: 5.0%",
    );
    expect(healthScoreFigures([]).figures).toEqual([]);
  });

  it("counts events and deals", () => {
    expect(
      text(
        timelineFigures([
          { event_date: "2026-10-02" },
          { event_date: "2025-01-05" },
        ]),
      ),
    ).toBe("Events: 2 | Latest: Oct 2, 2026");
    expect(timelineFigures([]).figures).toEqual([]);
    expect(text(dealCountFigures([{}, {}]))).toBe("Deals: 2");
  });
});

describe("a picked outcome on source performance", () => {
  const won = { label: "Won", count: "won", amount: "won_usd" };
  const rows = [
    { grp: "partner", label: "Partner", deals: 9, won: 4, won_usd: 4000 },
    { grp: "inbound", label: "Inbound", deals: 9, won: 6, won_usd: 900 },
    { grp: "unknown", label: "Unknown", deals: 9, won: 8, won_usd: 1 },
  ];
  const say = (f: { label: string; value: string }[]) =>
    f.map((x) => `${x.label}: ${x.value}`).join(" | ");

  it("names the known source most of it comes from", () => {
    expect(say(flowFigures(rows, undefined, won, []))).toBe(
      "Most won from: Inbound 6",
    );
  });

  it("gives the picked pair's own deals and value", () => {
    expect(say(flowFigures(rows, "partner", won, []))).toBe(
      "Partner → Won: 4 deals · $4K",
    );
  });
});

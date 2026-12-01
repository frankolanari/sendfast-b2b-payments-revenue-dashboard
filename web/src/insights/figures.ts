/**
 * What a chart says, as labelled figures in fixed forms (owner, 2026-11-30: no written findings).
 * The figures come from the card's rows; choosing which row to show follows the fairness rules
 * (a minimum sample, no ranking of one group or of missing data, nothing flagged when there is
 * nothing to flag). No metric is worked out here.
 */
import type { Row } from "@/api/useCard";
import {
  count,
  currency,
  day,
  days,
  month,
  percent,
  toNumber,
} from "@/lib/format";
import {
  cap,
  knownGroups,
  knownSources,
  median,
  MIN_SAMPLE,
  num,
  pickBy,
  plural,
} from "./common";
import { quarterName } from "@/lib/period";

export interface Figure {
  label: string;
  value: string;
}

export interface Figured {
  figures: Figure[];
  /** The row a chart should highlight, only when the comparison is fair. */
  highlight?: Row;
}

const figure = (label: string, value: string): Figure => ({ label, value });

export function repsBelowFigures(rows: Row[]): Figured {
  const r = rows[0];
  return {
    figures: [
      figure(
        "Forecast below target",
        r
          ? `${num(r.reps_below)} of ${plural(num(r.reps_with_target), "rep")}`
          : "no rep",
      ),
    ],
  };
}

export function repPipelineFigures(rows: Row[]): Figured {
  if (!rows.length) return { figures: [] };
  if (rows.length === 1)
    return {
      figures: [
        figure("Open", currency(rows[0].open_pipeline_usd)),
        figure("Past close date", percent(rows[0].past_due_share, 0)),
      ],
    };
  const worst = pickBy(rows, "past_due_share", "max");
  const share = num(worst?.past_due_share);
  if (!worst || share === 0)
    return { figures: [figure("Past close date", "none")] };
  return {
    figures: [
      figure(
        "Largest past-due share",
        `${String(worst.rep_name)} ${percent(share, 0)}`,
      ),
    ],
    highlight: share >= 0.1 ? worst : undefined,
  };
}

export function velocityFigures(
  total: Row | undefined,
  groups: Row[],
  dimension: string,
): Figured {
  if (!total || num(total.closed_deals) < MIN_SAMPLE)
    return {
      figures: [
        figure("Too few closed deals to measure", `under ${MIN_SAMPLE}`),
      ],
    };
  const figures = [
    figure(
      "Won revenue per day",
      toNumber(total.velocity_usd_per_day) === null
        ? "–"
        : currency(total.velocity_usd_per_day),
    ),
  ];
  const sized = knownGroups(groups).filter(
    (r) => num(r.closed_deals) >= MIN_SAMPLE,
  );
  const best =
    sized.length > 1 ? pickBy(sized, "velocity_usd_per_day", "max") : undefined;
  if (!best || !num(best.velocity_usd_per_day)) return { figures };
  figures.push(
    figure(
      `Highest ${dimension}`,
      `${String(best.label)} ${currency(best.velocity_usd_per_day)}`,
    ),
  );
  return { figures, highlight: best };
}

/** Above this open share, deals are too young to say where they are lost. */
const STILL_OPEN_SHARE = 0.35;

/** The stage with the most lost value, when there are enough lost deals to rank stages. */
export function biggestLeak(rows: Row[]): Row | undefined {
  const stages = rows.filter(
    (r) => num(r.stage_rank) >= 1 && num(r.stage_rank) <= 4,
  );
  const lost = stages.reduce((a, r) => a + num(r.lost_here), 0);
  const top = pickBy(stages, "lost_here_usd", "max");
  return lost >= MIN_SAMPLE && top && num(top.lost_here_usd) > 0
    ? top
    : undefined;
}

export function funnelFigures(rows: Row[]): Figured {
  const at = (rank: number, key = "reached") =>
    num(rows.find((r) => num(r.stage_rank) === rank)?.[key]);
  const leads = at(0);
  if (!leads) return { figures: [] };
  const figures = [figure("Leads", count(leads)), figure("Won", count(at(5)))];
  // The step after won (owner, 2026-12-01): accounts that have transacted since.
  if (rows.some((r) => num(r.stage_rank) === 6))
    figures.push(figure("Transacting", count(at(6))));
  const deals = at(1);
  const open = [1, 2, 3, 4].reduce((a, k) => a + at(k, "open_here"), 0);
  if (deals && open / deals > STILL_OPEN_SHARE) {
    figures.push(
      figure("Deals still open", `${count(open)} of ${count(deals)}`),
    );
    return { figures };
  }
  const leak = leads >= MIN_SAMPLE ? biggestLeak(rows) : undefined;
  if (leak)
    figures.push(
      figure(
        "Most value lost at",
        `${cap(leak.stage)} ${currency(leak.lost_here_usd)}`,
      ),
    );
  return { figures, highlight: leak };
}

/** Rows are one per age bucket, as the chart shows them. */
export function ageingFigures(buckets: Row[]): Figured {
  if (!buckets.length) return { figures: [] };
  const old = buckets.find((r) => r.age_bucket === "Over 90 days");
  if (!old || !num(old.open_usd))
    return { figures: [figure("Open over 90 days", "none")] };
  const figures = [figure("Open over 90 days", currency(old.open_usd))];
  if (num(old.past_due_usd))
    figures.push(
      figure("Of that, past close date", currency(old.past_due_usd)),
    );
  return { figures };
}

/** The most deals won, then the most won value. Missing CRM values never rank. */
export function topPerformer(groups: Row[]): Row | undefined {
  return [...knownGroups(groups)]
    .filter((r) => num(r.won) > 0)
    .sort(
      (a, b) => num(b.won) - num(a.won) || num(b.won_usd) - num(a.won_usd),
    )[0];
}

/**
 * Source performance: the group the reader picked (or the only one), else the one with the most
 * wins. `stages` names the funnel stages in order, for where lost deals most often stopped.
 */
export function outcomeFigures(
  groups: Row[],
  focus: string | undefined,
  stages: readonly string[],
): Figured {
  if (!groups.some((r) => num(r.deals))) return { figures: [] };
  const picked =
    groups.find((r) => r.grp === focus) ??
    (groups.length === 1 ? groups[0] : undefined);
  const best = picked ?? topPerformer(groups);
  if (!best) return { figures: [figure("Deals won", "none yet")] };
  const won = `${count(best.won)} of ${plural(num(best.deals), "deal")}`;
  const tied =
    knownGroups(groups).filter((r) => num(r.won) === num(best.won)).length > 1;
  const figures = picked
    ? [
        figure(String(best.label), `${won} won`),
        figure("Still open", currency(best.open_usd)),
      ]
    : [
        figure(
          tied ? "Tied for most wins" : "Most wins",
          `${String(best.label)} ${won}`,
        ),
      ];
  const stage = stages[num(best.lost_stage_rank) - 1];
  if (num(best.lost) >= 3 && stage)
    figures.push(figure("Lost deals most often stopped at", stage));
  return { figures, highlight: best };
}

/** Rows are one per month, with a column per source, as the chart shows them. */
export function byMonthFigures(
  rows: Row[],
  sources: readonly string[],
): Figured {
  const sums = sources
    .map((s) => ({ source: s, usd: rows.reduce((a, r) => a + num(r[s]), 0) }))
    .filter((x) => x.usd > 0);
  if (sums.length === 1)
    return {
      figures: [figure(cap(sums[0].source), currency(sums[0].usd))],
    };
  const top = sums
    .filter((x) => x.source !== "unknown")
    .sort((a, b) => b.usd - a.usd)[0];
  return {
    figures: top
      ? [figure("Largest source", `${cap(top.source)} ${currency(top.usd)}`)]
      : [],
  };
}

const oneDecimal = (v: unknown) => days(Math.round(num(v) * 10) / 10);

export function stageDaysFigures(rows: Row[]): Figured {
  if (!rows.length) return { figures: [] };
  const sized = rows.filter((r) => num(r.stage_entries) >= MIN_SAMPLE);
  if (sized.length < 2)
    return {
      figures: [
        figure("Too few stage entries to compare", `under ${MIN_SAMPLE}`),
      ],
    };
  const slow = pickBy(sized, "median_days_in_stage", "max")!;
  return {
    figures: [
      figure(
        "Longest median wait",
        `${cap(slow.stage)} ${oneDecimal(slow.median_days_in_stage)}`,
      ),
    ],
    highlight: slow,
  };
}

export function movementFigures(rows: Row[]): Figured {
  if (!rows.some((r) => num(r.amount_usd))) return { figures: [] };
  const of = (category: string) =>
    Math.abs(num(rows.find((r) => r.category === category)?.amount_usd));
  return {
    figures: [
      figure("At quarter start", currency(of("start"))),
      figure("Now or at quarter end", currency(of("end"))),
      figure("Won", currency(of("won"))),
    ],
  };
}

/** The last complete quarter, else the running one. Under the sample floor: counts, no rate. */
export function slippageFigures(rows: Row[]): Figured {
  const row =
    [...rows].reverse().find((r) => r.is_complete === true) ?? rows.at(-1);
  if (!row) return { figures: [] };
  const due = num(row.due_deals);
  const value =
    due < MIN_SAMPLE
      ? `${count(row.slipped_deals)} of ${plural(due, "deal")}`
      : `${percent(row.slippage_rate, 0)} of ${plural(due, "deal")}`;
  const so = row.is_complete === true ? "" : " so far";
  return {
    figures: [
      figure(`${quarterName(String(row.quarter_start))} slipped${so}`, value),
    ],
    highlight: row,
  };
}

export function closeMonthFigures(rows: Row[]): Figured {
  const top = pickBy(rows, "month_open_usd", "max");
  if (!top) return { figures: [] };
  return {
    figures: [
      figure(
        "Largest close month",
        `${month(String(top.month))} ${currency(top.month_open_usd)}`,
      ),
    ],
  };
}

/** Rates on fewer payments than this are not compared. */
const MIN_PAYMENTS = MIN_SAMPLE * 10;

export function atRiskFigures(rows: Row[]): Figured {
  const top = pickBy(rows, "revenue_at_risk_usd", "max");
  if (!top) return { figures: [figure("Accounts", "none")] };
  return {
    figures: [
      figure("Accounts", count(rows.length)),
      figure(
        rows.length > 1 ? "Largest" : String(top.account_name),
        `${rows.length > 1 ? `${String(top.account_name)} ` : ""}${currency(top.revenue_at_risk_usd)} a month`,
      ),
    ],
  };
}

export function healthFigures(rows: Row[]): Figured {
  if (!rows.length) return { figures: [] };
  const of = (status: string) =>
    count(num(rows.find((r) => r.health_status === status)?.accounts));
  return {
    figures: [
      figure("Healthy", of("healthy")),
      figure("On watch", of("watch")),
      figure("At risk", of("at_risk")),
    ],
  };
}

export function riskByRepFigures(rows: Row[]): Figured {
  const top = pickBy(rows, "revenue_at_risk_usd", "max");
  if (!top || !num(top.revenue_at_risk_usd)) return { figures: [] };
  return {
    figures: [
      figure(
        "Most at risk",
        `${String(top.rep_name)} ${currency(top.revenue_at_risk_usd)}`,
      ),
    ],
    highlight: rows.length > 1 ? top : undefined,
  };
}

/**
 * The corridor-month furthest above that corridor's usual (median) failure rate, from twice it.
 * `corridor` is the one to draw in colour: the spike's, else the one with the highest usual rate.
 */
export function corridorFigures(rows: Row[]): Figured & { corridor?: string } {
  const by = new Map<string, Row[]>();
  for (const r of rows) {
    if (num(r.transactions) < MIN_PAYMENTS) continue;
    by.set(String(r.corridor), [...(by.get(String(r.corridor)) ?? []), r]);
  }
  if (!by.size)
    return {
      figures: [
        figure("Too few payments to judge", `under ${MIN_PAYMENTS} a month`),
      ],
    };
  let worst: { row: Row; ratio: number; usual: number } | undefined;
  let highest: { corridor: string; usual: number } | undefined;
  for (const [corridor, list] of by) {
    const usual = median(list.map((r) => num(r.failure_rate)));
    if (!highest || usual > highest.usual) highest = { corridor, usual };
    for (const row of list) {
      const ratio = usual ? num(row.failure_rate) / usual : 0;
      if (list.length >= 3 && (!worst || ratio > worst.ratio))
        worst = { row, ratio, usual };
    }
  }
  if (!worst || worst.ratio < 2)
    return {
      figures: [figure("Spikes of twice the usual rate", "none")],
      corridor: highest?.corridor,
    };
  return {
    figures: [
      figure(
        "Spike",
        `${String(worst.row.corridor)} ${percent(worst.row.failure_rate)} in ${month(String(worst.row.month))}`,
      ),
      figure("Its usual month", percent(worst.usual)),
    ],
    highlight: worst.row,
    corridor: String(worst.row.corridor),
  };
}

export function railFigures(rows: Row[]): Figured {
  const top = pickBy(
    rows.filter((r) => num(r.transactions) >= MIN_PAYMENTS),
    "failure_rate",
    "max",
  );
  if (!top)
    return {
      figures: [figure("Too few payments to compare", `under ${MIN_PAYMENTS}`)],
    };
  return {
    figures: [
      figure(
        "Highest",
        `${String(top.corridor)} on ${String(top.rail).toUpperCase()} ${percent(top.failure_rate)}`,
      ),
    ],
    highlight: top,
  };
}

export function concentrationFigures(top: Row[], top10Share: unknown): Figured {
  const first = top[0];
  if (!first) return { figures: [] };
  const figures = [
    figure(
      "Largest account",
      `${String(first.account_name)} ${percent(first.share_of_net_revenue, 0)}`,
    ),
  ];
  if (toNumber(top10Share) !== null)
    figures.push(figure("Top 10 together", percent(top10Share, 0)));
  return { figures, highlight: top.length > 1 ? first : undefined };
}

export function disputeFigures(rows: Row[]): Figured {
  const peak = pickBy(
    rows.filter((r) => num(r.succeeded) >= MIN_PAYMENTS),
    "dispute_return_rate",
    "max",
  );
  if (!peak)
    return {
      figures: [
        figure("Too few payments to judge", `under ${MIN_PAYMENTS} a month`),
      ],
    };
  return {
    figures: [
      figure(
        "Peak month",
        `${month(String(peak.month))} ${percent(peak.dispute_return_rate, 2)}`,
      ),
    ],
    highlight: peak,
  };
}

/** Rows are one per month with its total, as the chart shows them. */
export function trendFigures(rows: Row[]): Figured {
  const shown = rows.length > 1 ? [rows[0], rows[rows.length - 1]] : rows;
  return {
    figures: shown.map((r) =>
      figure(month(String(r.month)), currency(r.total)),
    ),
  };
}

export function bridgeFigures(
  rows: Row[],
  labels: Record<string, string>,
): Figured {
  const moves = rows.filter((r) => r.step !== "start" && r.step !== "end");
  if (!moves.length) return { figures: [] };
  const side = (label: string, sign: 1 | -1) => {
    const top = pickBy(
      moves.filter((r) => num(r.amount_usd) * sign > 0),
      "amount_usd",
      sign > 0 ? "max" : "min",
    );
    return figure(
      label,
      top
        ? `${labels[String(top.step)] ?? cap(top.step)} ${currency(Math.abs(num(top.amount_usd)))}`
        : "none",
    );
  };
  return { figures: [side("Largest gain", 1), side("Largest loss", -1)] };
}

export function cohortFigures(grid: Row[]): Figured {
  if (!grid.length) return { figures: [] };
  const sized = grid.filter(
    (r) =>
      num(r.months_since_live) === 12 && num(r.cohort_accounts) >= MIN_SAMPLE,
  );
  if (sized.length < 2)
    return {
      figures: [
        figure(
          "Too few accounts to compare cohorts",
          `under ${MIN_SAMPLE} a quarter`,
        ),
      ],
    };
  const weakest = pickBy(sized, "logo_retention", "min")!;
  const others = median(
    sized.filter((r) => r !== weakest).map((r) => num(r.logo_retention)),
  );
  return {
    figures: [
      figure(
        "Lowest at month 12",
        `${String(weakest.cohort_quarter)} ${percent(weakest.logo_retention, 0)}`,
      ),
    ],
    highlight:
      others - num(weakest.logo_retention) >= 0.1 ? weakest : undefined,
  };
}

export function activationFigures(rows: Row[]): Figured {
  const of = (speed: string) => rows.find((r) => r.activation_speed === speed);
  const slow = of("slow");
  const fast = of("fast");
  if (
    !slow ||
    !fast ||
    num(slow.accounts) < MIN_SAMPLE ||
    num(fast.accounts) < MIN_SAMPLE
  )
    return {
      figures: [
        figure("Too few accounts to compare", `under ${MIN_SAMPLE} each`),
      ],
    };
  const rate = (label: string, r: Row) =>
    figure(label, `${percent(r.churn_rate)} of ${count(r.accounts)}`);
  const [low, high] = [slow, fast].sort(
    (a, b) => num(a.churn_rate) - num(b.churn_rate),
  );
  // Highlighted only when one rate is at least a fifth above the other.
  const apart =
    num(high.churn_rate) > 0 &&
    num(high.churn_rate) >= 1.2 * num(low.churn_rate);
  return {
    figures: [
      rate("Slow starters churned", slow),
      rate("Fast starters churned", fast),
    ],
    highlight: apart ? high : undefined,
  };
}

export function firstYearFigures(rows: Row[]): Figured {
  const key = "median_net_revenue_first_12m_usd";
  if (!rows.length) return { figures: [] };
  const over = (r: Row) =>
    `${currency(r[key])} over ${plural(num(r.accounts), "account")}`;
  if (rows.length === 1)
    return {
      figures: [figure(`${cap(rows[0].lead_source)} median`, over(rows[0]))],
    };
  const sized = knownSources(rows).filter((r) => num(r.accounts) >= MIN_SAMPLE);
  if (sized.length < 2)
    return {
      figures: [
        figure(
          "Too few accounts to compare sources",
          `under ${MIN_SAMPLE} each`,
        ),
      ],
    };
  const best = pickBy(sized, key, "max")!;
  const rest = median(sized.filter((r) => r !== best).map((r) => num(r[key])));
  return {
    figures: [
      figure("Highest median", `${cap(best.lead_source)} ${over(best)}`),
    ],
    highlight: rest && num(best[key]) >= 1.2 * rest ? best : undefined,
  };
}

export function accountFigures(profile: Row | undefined): Figured {
  if (!profile) return { figures: [] };
  const status = profile.churn_type
    ? `Churned (${cap(profile.churn_type).toLowerCase()})`
    : profile.health_status
      ? cap(String(profile.health_status).replace("_", " "))
      : "Not yet live";
  return { figures: [figure("Status", status)] };
}

/** A total the query gives on every row. */
export function totalFigures(
  rows: Row[],
  label: string,
  column: string,
): Figured {
  if (!rows.length) return { figures: [] };
  return { figures: [figure(label, currency(rows[0][column]))] };
}

export function healthScoreFigures(rows: Row[]): Figured {
  const last = rows[rows.length - 1];
  if (!last) return { figures: [] };
  const figures = [
    figure(month(String(last.month)), `${count(last.health_score)} of 100`),
  ];
  if (toNumber(last.failure_rate) !== null)
    figures.push(figure("Payments failing", percent(last.failure_rate)));
  return { figures };
}

/** Rows are newest first. */
export function timelineFigures(rows: Row[]): Figured {
  if (!rows.length) return { figures: [] };
  return {
    figures: [
      figure("Events", count(rows.length)),
      figure("Latest", day(String(rows[0].event_date).slice(0, 10))),
    ],
  };
}

export function dealCountFigures(rows: Row[]): Figured {
  return { figures: [figure("Deals", count(rows.length))] };
}

/** What is picked on Source performance, as figures; nothing picked: the usual ones. */
export function flowFigures(
  groups: Row[],
  focus: string | undefined,
  end: { label: string; count: string; amount: string } | undefined,
  stages: readonly string[],
): Figure[] {
  if (!end) return outcomeFigures(groups, focus, stages).figures;
  const picked = groups.find((r) => r.grp === focus);
  if (picked)
    return [
      figure(
        `${String(picked.label)} → ${end.label}`,
        `${plural(num(picked[end.count]), "deal")} · ${currency(picked[end.amount])}`,
      ),
    ];
  const top = pickBy(
    knownGroups(groups).filter((r) => num(r[end.count]) > 0),
    end.count,
    "max",
  );
  return [
    figure(
      `Most ${end.label.toLowerCase()} from`,
      top ? `${String(top.label)} ${count(top[end.count])}` : "none",
    ),
  ];
}

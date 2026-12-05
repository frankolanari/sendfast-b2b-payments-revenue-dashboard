import { expect, test, type Page } from "@playwright/test";

const PAGES = [
  {
    path: "/pipeline",
    name: "pipeline",
    charts: [
      "Sales funnel",
      "Pipeline movement",
      "Slippage by quarter",
      "Open pipeline by close month",
      "Pipeline ageing",
      "Source performance",
      "Pipeline created by month",
      "Sales velocity",
      "Time in stage",
      "Deals",
    ],
  },
  {
    path: "/forecast",
    name: "forecast",
    charts: [
      "Won against target",
      "Weighted forecast against target",
      "Pipeline coverage",
      "Win rate",
      "Sales cycle",
      "Deal size",
      "Cumulative performance",
      "What makes up the weighted forecast",
      "Coverage of what is left",
      "Pipeline by sales stage",
    ],
  },
  {
    path: "/revenue",
    name: "revenue",
    charts: [
      "Monthly net revenue",
      "Cohort retention",
      "Revenue bridge",
      "Churn by activation speed",
      "First-year revenue by lead source",
    ],
  },
  {
    path: "/team",
    name: "team",
    charts: ["Rep scorecard", "Open pipeline by rep"],
  },
  {
    path: "/risk",
    name: "risk",
    charts: [
      "Accounts and deals at risk",
      "Account health",
      "Revenue at risk by rep",
      "Failure rate by corridor",
      "Corridor and rail failures",
      "Revenue concentration",
      "Disputes and returns",
    ],
  },
  {
    path: "/accounts",
    name: "account-360",
    charts: [
      "Account profile",
      "Net revenue",
      "Payment volume",
      "Health score",
      "Timeline",
      "Deals",
    ],
  },
];

function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function settled(page: Page) {
  await expect(
    page.locator('[aria-busy="true"], [aria-label="Loading"]'),
  ).toHaveCount(0, { timeout: 30_000 });
}

// Every finite animation has finished (loading shimmers repeat for ever and are gone by now).
async function drawn(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          a.effect?.getTiming().iterations === Infinity,
      ),
  );
  // The chart kit also tweens in script, which getAnimations() cannot see.
  await page.waitForTimeout(2_000);
}

for (const p of PAGES) {
  test(`${p.name}: every chart renders with no console errors`, async ({
    page,
  }) => {
    const errors = watchConsole(page);
    // Charts animate in; without this the evidence screenshot catches them half drawn.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(p.path);
    for (const chart of p.charts) {
      const heading = page.getByRole("heading", {
        level: 2,
        name: chart,
        exact: true,
      });
      await expect(heading).toBeVisible();
    }
    await settled(page);
    await expect(
      page.getByText(/couldn.t load|isn.t in the static demo/i),
    ).toHaveCount(0);
    await drawn(page);
    await page.screenshot({
      path: `test-results/screens/${p.name}.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });
}

test("filters: one value at a time in the static demo, kept in the URL, removable", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/pipeline");
  await settled(page);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("button", { name: /^Segment filter/ }).click();
  await page.getByRole("menuitemcheckbox", { name: /^smb$/i }).click();
  await expect(page).toHaveURL(/segment=smb/);
  // The static demo holds one value at a time: a second one replaces the first.
  await page.getByRole("menuitemcheckbox", { name: /enterprise/i }).click();
  await expect(page).toHaveURL(/segment=enterprise(&|$)/);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: /^Lead source filter/ }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await settled(page);
  await expect(
    page.getByText(/couldn.t load|isn.t in the static demo/i),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Remove filter Segment/ }).click();
  await expect(page).not.toHaveURL(/segment=/);
  expect(errors).toEqual([]);
});

test("group by and focus change the source performance chart", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await settled(page);
  await page
    .getByRole("group", { name: "Source performance: group by" })
    .getByRole("button", { name: "Rep" })
    .click();
  await expect(page).toHaveURL(/outcome_by=rep/);
  const cards = page
    .getByRole("list", { name: "Focus on a group" })
    .getByRole("button");
  await cards.nth(2).click();
  await expect(cards.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/outcome_focus=/);
});

test("drill-through: an account name opens Account 360", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto("/risk");
  await settled(page);
  // The concentration list has rows at every data scale (the at-risk list may be empty).
  const link = page
    .locator("section", {
      has: page.getByRole("heading", {
        name: "Revenue concentration",
        exact: true,
      }),
    })
    .getByRole("link")
    .first();
  const name = await link.innerText();
  await link.click();
  await expect(page).toHaveURL(/\/accounts\?.*account=/);
  await settled(page);
  await expect(page.locator("#account-picker option:checked")).toHaveText(name);
  await expect(
    page.getByText(/couldn.t load|isn.t in the static demo/i),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("every chart offers its data and a CSV", async ({ page }) => {
  await page.goto("/revenue");
  await settled(page);
  await page.getByRole("button", { name: "Expand Revenue bridge" }).click();
  await page.getByRole("button", { name: "Show data: Revenue bridge" }).click();
  await expect(
    page.getByRole("region", { name: "Revenue bridge: data" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download Revenue bridge as CSV" })
    .click();
  expect((await download).suggestedFilename()).toBe("revenue-bridge.csv");
});

test("figures built from whole months say so", async ({ page }) => {
  // Revenue and take rate widen a picked day range to whole months (owner, 2026-11-30).
  for (const [path, labels] of [
    ["/revenue", 4], // net revenue, take rate, monthly net revenue, revenue bridge
    ["/risk", 2], // top-10 share, revenue concentration
    ["/accounts", 1], // net revenue
  ] as const) {
    await page.goto(path);
    await settled(page);
    await expect(page.getByText(/whole months/i)).toHaveCount(labels);
  }
  // The payment volume beside it is by day, so take rate says what its own volume covers.
  await page.goto("/revenue");
  await expect(
    page.getByText(/payment volume, both over whole months/i),
  ).toBeVisible();
});

test("team: a rep opens everything they own, in a window on the page", async ({
  page,
}) => {
  await page.goto("/team");
  await settled(page);
  const table = page.getByRole("region", { name: "Rep scorecard table" });
  await expect(
    table.getByRole("columnheader", { name: "Team", exact: true }),
  ).toBeVisible();
  await table.getByRole("row").nth(1).getByRole("button").click();
  const book = page.getByRole("dialog");
  for (const tab of ["Accounts", "Deals", "Leads"])
    await expect(
      book.getByRole("button", { name: new RegExp(`^${tab} \\d`) }),
    ).toBeVisible();
  await expect(
    book.getByRole("table").locator("tbody tr").first(),
  ).toBeVisible();
  await book.getByRole("button", { name: /^Deals \d/ }).click();
  await expect(
    book.getByRole("columnheader", { name: /Outcome/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/team$|\/team\?(?!.*owner_id)/);
});

test("no page scrolls sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of PAGES) {
    await page.goto(p.path);
    await settled(page);
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        { message: p.path },
      )
      .toBe(0);
  }
});

test("cards carry no filter or data buttons until opened", async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p.path);
    await settled(page);
    await expect(
      page.getByRole("button", { name: /^(Filter |Show data|Download )/ }),
      p.path,
    ).toHaveCount(0);
  }
});

test("a card opens in a focus window; its filters end when it closes", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/pipeline");
  await settled(page);
  const url = page.url();
  const note = /Pipeline created per month, by lead source, /;
  // A click on the card itself opens nothing (owner, 2026-12-01): only the expand button does.
  await page.getByText(note).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Expand Pipeline created by month" })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Pipeline created by month",
  });
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("button", { name: "Filter Pipeline created by month" })
    .click();
  await page
    .getByRole("dialog", { name: /its own filter/ })
    .getByRole("combobox")
    .first()
    .selectOption("y2025");
  await page.keyboard.press("Escape");
  await expect(dialog.getByText(note)).toContainText("2025");
  expect(page.url()).toBe(url);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(note)).toContainText("last 12 months");
  expect(errors).toEqual([]);
});

test("a number card opens too, and Escape closes it", async ({ page }) => {
  await page.goto("/forecast");
  await settled(page);
  await page.getByRole("button", { name: "Expand Win rate" }).click();
  const dialog = page.getByRole("dialog", { name: "Win rate" });
  await expect(
    dialog.getByRole("button", { name: "Filter Win rate" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the page filter bar shows one period control", async ({ page }) => {
  await page.goto("/forecast");
  await settled(page);
  const bar = page.getByRole("search", { name: "Filters" });
  await expect(bar.getByRole("combobox")).toHaveCount(1);
  await bar.getByRole("combobox").selectOption("q:2026-3");
  await expect(page).toHaveURL(/period=q%3A2026-3/);
});

test("pages come in the owner's order and the dashboard opens on Pipeline", async ({
  page,
}) => {
  await page.goto("/");
  await settled(page);
  await expect(
    page.getByRole("navigation", { name: "Pages" }).getByRole("link"),
  ).toHaveText([
    "Pipeline & funnel",
    "Forecast",
    "Revenue & retention",
    "Team",
    "Account & deal risk",
    "Account 360",
    "Docs",
  ]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Pipeline & funnel",
  );
});

test("an old Overview link leads to Forecast and keeps its filters", async ({
  page,
}) => {
  await page.goto("/overview?period=q%3A2026-3");
  await settled(page);
  await expect(page).toHaveURL(/\/forecast\?period=q%3A2026-3$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Forecast");
});

test("the funnel's cards are titled as drop-off", async ({ page }) => {
  await page.goto("/pipeline");
  await settled(page);
  const funnel = page.locator("section", {
    has: page.getByRole("heading", { name: "Sales funnel", exact: true }),
  });
  await expect(
    funnel.getByRole("heading", { level: 3, name: "Drop-off by stage" }),
  ).toBeVisible();
  await expect(funnel.getByText(/still open is not lost/i)).toBeVisible();
  await expect(
    funnel.getByRole("list", { name: "Drop-off by stage" }),
  ).toBeVisible();
});

test("a drop-off card lists who dropped off, with search, sorting and download", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/pipeline");
  await settled(page);
  const card = page.getByRole("button", {
    name: "Negotiation: who dropped off",
  });
  const lost = Number(
    (await card.innerText())
      .match(/lost · ([\d,]+) deals/)![1]!
      .replace(/,/g, ""),
  );
  await card.click();
  const list = page.getByRole("dialog", { name: "Negotiation" });
  await expect(
    list.getByRole("button", { name: "Dropped off" }),
  ).toHaveAttribute("aria-pressed", "true");
  const body = list.getByRole("table").locator("tbody tr");
  await expect(body).toHaveCount(lost);
  // Newest entry first, and any column can be sorted.
  await expect(
    list.getByRole("columnheader", { name: /Entered stage/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await list.getByRole("button", { name: "Company" }).click();
  await expect(
    list.getByRole("columnheader", { name: /Company/ }),
  ).toHaveAttribute("aria-sort", "ascending");
  const first = await body.first().locator("th").innerText();
  await list
    .getByRole("searchbox", { name: "Search company or owner" })
    .fill(first);
  await expect(body.first().locator("th")).toHaveText(first);
  expect(await body.count()).toBeLessThan(lost);
  const download = page.waitForEvent("download");
  await list.getByRole("button", { name: "Download CSV" }).click();
  expect((await download).suggestedFilename()).toBe(
    "negotiation-dropped-off.csv",
  );
  await list.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a funnel stage lists everyone who reached it", async ({ page }) => {
  await page.goto("/pipeline");
  await settled(page);
  const segment = page.getByRole("button", {
    name: /^Proposal: [\d,]+ leads$/,
  });
  const reached = Number(
    (await segment.getAttribute("aria-label"))!
      .match(/([\d,]+) leads/)![1]!
      .replace(/,/g, ""),
  );
  await segment.click();
  const list = page.getByRole("dialog", { name: "Proposal" });
  await expect(
    list.getByRole("button", { name: "All that reached" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(list.getByRole("table").locator("tbody tr")).toHaveCount(
    reached,
  );
  // The list opens on its own: no focus window behind it.
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the stage list also opens from inside the funnel's window", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await settled(page);
  await page.getByRole("button", { name: "Expand Sales funnel" }).click();
  const funnel = page.getByRole("dialog", { name: "Sales funnel" });
  await funnel.getByRole("button", { name: "Leads: who dropped off" }).click();
  const list = page.getByRole("dialog", { name: "Leads" });
  await expect(list.getByRole("table")).toBeVisible();
  await list.getByRole("button", { name: "Close" }).click();
  await expect(funnel).toBeVisible();
});

test("source performance isolates what is picked and lists its deals", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/pipeline");
  await settled(page);
  const card = page.locator("section", {
    has: page.getByRole("heading", { name: "Source performance", exact: true }),
  });
  const ends = card.last().getByRole("group", { name: "Follow an outcome" });
  await ends.getByRole("button", { name: "Won" }).click();
  await expect(ends.getByRole("button", { name: "Won" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Nothing else on the page moves, and the card does not open.
  await expect(page).not.toHaveURL(/segment=|lead_source=/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const first = card
    .last()
    .getByRole("list", { name: "Focus on a group" })
    .getByRole("button")
    .first();
  await expect(first).toContainText(/\d+ won/);
  await card.last().getByRole("button", { name: "See deals" }).click();
  const list = page.getByRole("dialog", { name: "Won" });
  await expect(
    list.getByRole("button", { name: "Won", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    list.getByRole("table").locator("tbody tr").first(),
  ).toContainText("Won");
  await list.getByRole("button", { name: "Close" }).click();
  // One source too: the pair.
  await first.click();
  await card.last().getByRole("button", { name: "See deals" }).click();
  await expect(page.getByRole("dialog", { name: /→ Won$/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await card.last().getByRole("button", { name: "Clear" }).click();
  await expect(
    card.last().getByRole("button", { name: "See deals" }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a chart click never filters the page", async ({ page }) => {
  await page.goto("/team");
  await settled(page);
  await expect(page.getByRole("button", { name: /^Filter by / })).toHaveCount(
    0,
  );
  await page.goto("/risk");
  await settled(page);
  const corridor = page
    .locator("section", {
      has: page.getByRole("heading", {
        name: "Corridor and rail failures",
        exact: true,
      }),
    })
    .last();
  // Sort buttons sit in the heading; no row may filter the page.
  await expect(
    corridor.getByRole("table").locator("tbody").getByRole("button"),
  ).toHaveCount(0);
});

test("pipeline reads funnel, then sources, then movement", async ({ page }) => {
  await page.goto("/pipeline");
  await settled(page);
  await expect(page.locator("main section[aria-labelledby] > h2")).toHaveText([
    "Funnel and leakage",
    "Where deals come from",
    "How the pipeline moved",
    "Deal list",
  ]);
});

test("the risk page lists customers and deals to act on", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto("/risk");
  await settled(page);
  const card = page
    .locator("section", {
      has: page.getByRole("heading", {
        name: "Accounts and deals at risk",
        exact: true,
      }),
    })
    .last();
  const tabs = card.getByRole("group", { name: "Show" });
  await expect(
    tabs.getByRole("button", { name: /^Customers at risk · \d+$/ }),
  ).toHaveAttribute("aria-pressed", "true");
  const deals = tabs.getByRole("button", { name: /^Deals at risk · \d+$/ });
  const n = Number((await deals.innerText()).match(/· (\d+)/)![1]);
  await deals.click();
  const body = card.getByRole("table").locator("tbody tr");
  await expect(body).toHaveCount(n);
  await expect(card.getByRole("table")).toContainText("Past close date");
  await expect(card.getByRole("table")).toContainText(/Date moved \d+ times/);
  const search = card.getByRole("searchbox", {
    name: "Search company or owner",
  });
  // Search finds what matches, whoever owns the deals: the company and the owner are taken from
  // the list itself, so this holds on any data.
  const table = card.getByRole("table");
  const headers = await table.getByRole("columnheader").allInnerTexts();
  const at = (name: string) => headers.findIndex((h) => h.trim() === name);
  expect(at("Company")).toBeGreaterThanOrEqual(0);
  expect(at("Owner")).toBeGreaterThanOrEqual(0);
  const cell = async (name: string) =>
    (await body.first().locator("td").nth(at(name)).innerText()).trim();
  const company = await cell("Company");
  const owner = await cell("Owner");
  for (const [term, shown] of [
    [company, (row: string) => row.includes(company)],
    [owner, (row: string) => row.includes(owner)],
  ] as const) {
    await search.fill(term);
    await expect
      .poll(async () => {
        const rows = await body.allInnerTexts();
        return rows.length > 0 && rows.length <= n && rows.every(shown);
      })
      .toBe(true);
  }
  await search.fill("zz no such company");
  await expect(body).toHaveCount(0);
  await search.fill("");
  await expect(body).toHaveCount(n);
  await card.getByRole("button", { name: "Deal size" }).click();
  await expect(
    card.getByRole("columnheader", { name: /Deal size/ }),
  ).toHaveAttribute("aria-sort", "descending");
  // Downloading is in the expanded view, and takes the list as shown.
  await page
    .getByRole("button", { name: "Expand Accounts and deals at risk" })
    .click();
  const open = page.getByRole("dialog", { name: "Accounts and deals at risk" });
  const download = page.waitForEvent("download");
  await open.getByRole("button", { name: "Download CSV" }).click();
  expect((await download).suggestedFilename()).toBe("deals-at-risk.csv");
  await open.getByRole("button", { name: "Close", exact: true }).click();
  await page.goto("/forecast");
  await settled(page);
  await expect(
    page.getByRole("heading", {
      name: /Needs attention|Top deals closing|Deals to act on/,
    }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("account health opens the accounts in a status, from the card or the bar", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/risk");
  await settled(page);
  const tile = page.getByRole("button", { name: "Watch: see accounts" });
  const n = Number((await tile.innerText()).match(/Watch\s+([\d,]+)/)![1]);
  await tile.click();
  const list = page.getByRole("dialog", { name: "Account health" });
  await expect(
    list.getByRole("button", { name: `Watch · ${n}` }),
  ).toHaveAttribute("aria-pressed", "true");
  const body = list.getByRole("table").locator("tbody tr");
  await expect(body).toHaveCount(n);
  await expect(
    list.getByRole("button", { name: "Download CSV" }),
  ).toBeVisible();
  await list.getByRole("button", { name: /^At risk · / }).click();
  expect(await body.count()).toBeLessThan(n);
  await list.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The coloured bar does the same.
  await page.getByRole("button", { name: /^Watch share of the bar/ }).click();
  await expect(list.getByRole("table").locator("tbody tr")).toHaveCount(n);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("open pipeline is the same figure on Pipeline and on Forecast at All time", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await settled(page);
  const tile = page.locator("div.rounded-xl", {
    has: page.getByText("Open pipeline", { exact: true }),
  });
  await expect(tile).toContainText("of it past its close date");
  const total = (await tile.innerText()).match(/\$[\d.]+[KMB]?/)![0];

  await page.goto("/forecast?period=all");
  await settled(page);
  const stages = page.locator("section", {
    has: page.getByRole("heading", {
      name: "Pipeline by sales stage",
      exact: true,
    }),
  });
  await expect(stages.last()).toContainText(`${total} open = `);
  await expect(stages.last()).toContainText("past close date");
});

test("the forecast composition shows its working and lists the deals behind a part", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/forecast");
  await settled(page);
  const card = page
    .locator("section", {
      has: page.getByRole("heading", {
        name: "What makes up the weighted forecast",
        exact: true,
      }),
    })
    .last();
  const row = card
    .getByRole("table", { name: /How the forecast adds up/ })
    .getByRole("row", { name: /Negotiation/ });
  await expect(row).toContainText(/\d+\.\d% \(\d+ of \d+\)/);
  const counted = await row.getByRole("cell").last().innerText();
  await expect(card.getByText(/deal value × chance of winning/)).toBeVisible();

  await row.getByRole("button", { name: "Negotiation" }).click();
  const list = page.getByRole("dialog", { name: "Negotiation" });
  await expect(list).toContainText(/deals · \$[\d,]+ × [\d.]+% \(\d+ of \d+\)/);
  for (const name of [/Company/, /Chance of winning/, /Counted/, /Close date/])
    await expect(list.getByRole("columnheader", { name })).toBeVisible();
  await expect(
    list.getByRole("button", { name: /Download CSV/ }),
  ).toBeVisible();
  // The list's counted column adds up to the sum in its heading, and to the card's figure.
  const total = Number(
    (await list.innerText()).match(/= \$([\d,]+)/)![1]!.replace(/,/g, ""),
  );
  const cells = await list
    .locator("tbody tr td:nth-last-child(2)")
    .allInnerTexts();
  const sum = cells.reduce((s, v) => s + Number(v.replace(/[$,]/g, "")), 0);
  expect(Math.abs(sum - total)).toBeLessThanOrEqual(cells.length);
  expect(counted).toBe(
    total >= 1e6
      ? `$${(total / 1e6).toFixed(1)}M`
      : `$${(total / 1e3).toFixed(1)}K`,
  );
  expect(errors).toEqual([]);
});

test("a chance of winning lists the closed deals it is counted from", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/forecast");
  await settled(page);
  const table = page.getByRole("table", { name: /Chance of winning by stage/ });
  const row = table.getByRole("row", { name: /Negotiation/ });
  const [closed, won, lost] = (await row.getByRole("cell").allInnerTexts()).map(
    Number,
  );
  expect(won! + lost!).toBe(closed);
  await row.getByRole("button", { name: /%/ }).click();
  const list = page.getByRole("dialog", { name: /Negotiation/ });
  await expect(list).toContainText(`${won} won ÷ ${closed} closed`);
  await expect(list.locator("tbody tr")).toHaveCount(closed!);
  await list.getByRole("button", { name: "Lost", exact: true }).click();
  await expect(list.locator("tbody tr")).toHaveCount(lost!);
  expect(errors).toEqual([]);
});

test("the forecast page shows coverage needed and past forecast accuracy", async ({
  page,
}) => {
  await page.goto("/forecast");
  await settled(page);
  await expect(page.getByText(/× needed \(1 ÷/)).toBeVisible();
  const accuracy = page.getByRole("table", { name: /Forecast accuracy/ });
  // One accuracy per method: the weighted and the quarter-end forecast.
  await expect(
    accuracy.getByRole("columnheader", { name: "Accuracy" }),
  ).toHaveCount(2);
  await expect(accuracy.getByRole("row", { name: /Q3 2026/ })).toContainText(
    "%",
  );
});

test("the quarter-end forecast shows its formula, its rates and the deals behind them", async ({
  page,
}) => {
  await page.goto("/forecast");
  await settled(page);
  const formula = page.getByRole("group", {
    name: "The formula, with today's figures",
  });
  for (const term of [
    "Quarter-end forecast",
    "Won so far",
    "Expected new business",
  ])
    await expect(formula).toContainText(term);
  const parts = page.getByRole("table", {
    name: /How the quarter-end forecast adds up/,
  });
  await expect(
    parts.getByRole("row", { name: /Expected new business/ }),
  ).toContainText(/÷ \d quarters?/);
  await expect(parts.getByRole("row", { name: /Negotiation/ })).toContainText(
    /% \(\d+ of \d+\)/,
  );

  // A rate lists the deals it is measured on, with its sum written out.
  await page
    .getByRole("button", {
      name: /Negotiation deals behind the chance by quarter end/,
    })
    .click();
  const rate = page.getByRole("dialog");
  await expect(rate).toContainText(
    /\d+ won by quarter end ÷ \d+ open and due \d+ days into/,
  );
  await expect(rate.getByRole("row").nth(1)).toBeVisible();
  await rate.getByRole("button", { name: "Close", exact: true }).click();

  // New business lists the earlier quarters' wins it averages.
  await parts.getByRole("button", { name: "Expected new business" }).click();
  const fresh = page.getByRole("dialog");
  await expect(fresh).toContainText(/won outside the forecast in Q\d \d{4}/);
  await expect(
    fresh.getByRole("columnheader", { name: /Won in/ }),
  ).toBeVisible();
  await fresh.getByRole("button", { name: "Close", exact: true }).click();

  await expect(
    page
      .getByRole("table", { name: /Forecast accuracy/ })
      .getByRole("columnheader", { name: "Quarter-end forecast" }),
  ).toBeVisible();
});

test("the funnel ends with transacting, and won deals not yet transacting are listed", async ({
  page,
}) => {
  await page.goto("/pipeline?period=all");
  await settled(page);
  const funnel = page.locator("section", {
    has: page.getByRole("heading", { name: "Sales funnel", exact: true }),
  });
  await expect(funnel.getByText(/Transacting \d/).first()).toBeVisible();
  const cards = funnel.getByRole("list", { name: "Drop-off by stage" });
  await expect(cards.getByRole("listitem")).toHaveCount(7);
  await cards
    .getByRole("button", { name: "Won: won, not yet transacting" })
    .click();
  const list = page.getByRole("dialog", { name: "Won" });
  await expect(
    list.getByRole("button", { name: "Not yet transacting" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    list.getByRole("table").locator("tbody tr").first(),
  ).toContainText("Not yet transacting");
  await list.getByRole("button", { name: "Close", exact: true }).click();
  await cards
    .getByRole("button", { name: "Transacting: see the deals" })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Transacting" })
      .getByRole("columnheader", {
        name: /First payment/,
      }),
  ).toBeVisible();
});

test("source performance follows won deals on to transacting", async ({
  page,
}) => {
  await page.goto("/pipeline?period=all");
  await settled(page);
  const card = page
    .locator("section", {
      has: page.getByRole("heading", {
        name: "Source performance",
        exact: true,
      }),
    })
    .last();
  const ends = card.getByRole("group", { name: "Follow an outcome" });
  await ends.getByRole("button", { name: "Not yet transacting" }).click();
  await card.getByRole("button", { name: "See deals" }).click();
  const list = page.getByRole("dialog", { name: "Not yet transacting" });
  await expect(
    list.getByRole("table").locator("tbody tr").first(),
  ).toContainText("Won · not yet transacting");
});

test("a cohort square lists its accounts as they stood that month, and a quarter lists each month", async ({
  page,
}) => {
  await page.goto("/revenue");
  await settled(page);
  const grid = page.getByRole("table", {
    name: /Logo retention by go-live quarter/,
  });
  await grid.getByRole("row").nth(3).getByRole("cell").nth(3).click();
  const cell = page.getByRole("dialog");
  await expect(cell).toContainText(
    /\d+ of \d+ accounts active = \d+% logo retention/,
  );
  const inactive = cell.getByRole("button", { name: /^Not active \d+/ });
  const shown = Number(/\d+/.exec((await inactive.textContent()) ?? "")![0]);
  await inactive.click();
  await expect(cell.getByRole("table").locator("tbody tr")).toHaveCount(shown);
  await cell.getByRole("button", { name: "Close", exact: true }).click();

  await grid
    .getByRole("button", { name: /list its accounts month by month/ })
    .first()
    .click();
  const whole = page.getByRole("dialog");
  await expect(
    whole.getByRole("button", { name: "Active now", exact: true }),
  ).toBeVisible();
  await expect(
    whole.getByRole("table").getByRole("img").first(),
  ).toHaveAttribute("aria-label", /M0 /);
});

test("tables sort by any column, and velocity shows all deals above its groups", async ({
  page,
}) => {
  await page.goto("/team");
  await settled(page);
  const score = page.getByRole("region", { name: "Rep scorecard table" });
  await score.getByRole("button", { name: /^Won$/ }).click();
  await expect(
    score.getByRole("columnheader", { name: /^Won$/ }),
  ).toHaveAttribute("aria-sort", "descending");
  await page.goto("/pipeline");
  await settled(page);
  const velocity = page
    .locator("section", {
      has: page.getByRole("heading", { name: "Sales velocity", exact: true }),
    })
    .last();
  await expect(
    velocity.getByRole("group", { name: /All deals: sales velocity/ }),
  ).toBeVisible();
  await expect(velocity.getByRole("row", { name: /^All\b/ })).toHaveCount(0);
  await velocity.getByRole("button", { name: /Win rate/ }).click();
  await expect(
    velocity.getByRole("columnheader", { name: /Win rate/ }),
  ).toHaveAttribute("aria-sort", "descending");
});

test("while data loads, cards and lists show the shape of what is coming (owner, 2026-12-03)", async ({
  page,
}) => {
  // Hold every card's data back, so the loading state can be seen.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/snapshot/*.json", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/team");
  const loading = page.getByRole("status", { name: "Loading" });
  await expect(loading.first()).toBeVisible();
  // The card's frame is already there, with a table-shaped placeholder in it.
  const card = page.locator("section", {
    has: page.getByRole("heading", { name: "Rep scorecard", exact: true }),
  });
  await expect(card.getByRole("status", { name: "Loading" })).toBeVisible();
  release();
  await settled(page);
  await expect(loading).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Rep scorecard table" }),
  ).toBeVisible();
});

test("a list window shows a table-shaped placeholder until its rows arrive", async ({
  page,
}) => {
  await page.goto("/revenue");
  await settled(page);
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/snapshot/cohort_accounts.json", async (route) => {
    await held;
    await route.continue();
  });
  const grid = page.getByRole("table", {
    name: /Logo retention by go-live quarter/,
  });
  await grid.getByRole("row").nth(3).getByRole("cell").nth(3).click();
  const window = page.getByRole("dialog");
  await expect(window.getByRole("status", { name: "Loading" })).toBeVisible();
  await expect(window.getByRole("table")).toHaveCount(0);
  release();
  await expect(window.getByRole("status", { name: "Loading" })).toHaveCount(0);
  await expect(window.getByRole("table")).toBeVisible();
});

test("docs: the model, dictionary and metrics open, and a table opens its panel", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/docs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Documentation",
  );

  // Data model: the whole model is on the page, and picking a table shows it in focus.
  const model = page.getByRole("region", { name: "Data model" });
  await expect(
    model.getByRole("heading", { name: "Relationships", level: 2 }),
  ).toBeVisible();
  await model.getByRole("button", { name: "Pin dim_accounts" }).click();
  const panel = model.getByRole("complementary", {
    name: "About dim_accounts",
  });
  await expect(
    panel.getByRole("heading", { name: "dim_accounts" }),
  ).toBeVisible();
  await expect(panel.getByText(/^Joins \(\d+\)$/)).toBeVisible();
  await expect(page).toHaveURL(/#model\/dim_accounts$/);

  // Dictionary: search finds a column and its table.
  await page.getByRole("tab", { name: "Data dictionary" }).click();
  await page
    .getByPlaceholder("Search tables and columns")
    .fill("billing_customer_ref");
  await expect(page.getByText("stg_crm__accounts").first()).toBeVisible();

  // Metrics: filtered by the dashboard page they appear on, not by who owns them.
  await page.getByRole("tab", { name: "Metrics" }).click();
  const filter = page.getByRole("group", { name: "Dashboard page" });
  for (const name of [
    "All pages",
    "Pipeline & funnel",
    "Forecast",
    "Revenue & retention",
    "Team",
    "Account & deal risk",
  ])
    await expect(
      filter.getByRole("button", { name, exact: true }),
    ).toBeVisible();
  await expect(filter.getByRole("button", { name: "Finance" })).toHaveCount(0);
  await filter.getByRole("button", { name: "Revenue & retention" }).click();
  await expect(
    page.getByText("Take rate", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("10 metrics", { exact: true })).toBeVisible();
  await filter.getByRole("button", { name: "All pages" }).click();

  // A metric shows its formula, with what it is built from; one not in the semantic layer says so.
  const rate = page.locator("#metric-failure_rate");
  await expect(
    rate.getByText("failed_transactions / transactions"),
  ).toBeVisible();
  await expect(rate.getByText(/^failed_transactions = /)).toBeVisible();
  await expect(
    page
      .locator("#metric-top10_revenue_concentration")
      .getByText("MetricFlow has no ranking", { exact: false }),
  ).toBeVisible();
  await expect(
    page
      .locator("#metric-net_revenue_retention")
      .getByText("retention_current_usd / retention_earlier_usd"),
  ).toBeVisible();

  // Metrics: each names the mart column it is computed from; that opens the model.
  await page.getByRole("tab", { name: "Metrics" }).click();
  await page
    .getByRole("button", { name: "fct_opportunities.amount_usd" })
    .first()
    .click();
  await expect(
    page
      .getByRole("complementary", { name: "About fct_opportunities" })
      .getByRole("heading", { name: "fct_opportunities" }),
  ).toBeVisible();

  expect(errors).toEqual([]);
});

test("on a phone the page links keep the current page in view, and charts get a usable height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/docs");
  const nav = page.getByRole("navigation", { name: "Pages" });
  const current = nav.getByRole("link", { name: "Docs" });
  await expect(current).toBeVisible();
  await expect
    .poll(async () => {
      const [n, c] = await Promise.all([
        nav.boundingBox(),
        current.boundingBox(),
      ]);
      return n && c
        ? c.x >= n.x - 1 && c.x + c.width <= n.x + n.width + 1
        : false;
    })
    .toBe(true);
  // A wide chart is drawn tall enough to read (16 / 7 on 300px is a 130px sliver).
  await page.goto("/pipeline");
  const chart = page
    .getByLabel("Pipeline created by month and lead source")
    .first();
  await expect(chart).toBeVisible();
  const box = await chart.boundingBox();
  expect(box!.height).toBeGreaterThan(200);
});

test("docs: the page does not scroll sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/docs");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBe(0);
});

test("docs: the model shows every relationship, a table can be pinned, and it can be expanded", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.goto("/docs");
  const model = page.getByRole("region", { name: "Data model" });
  const whole = model.getByRole("heading", { name: "Relationships", level: 2 });
  await expect(whole).toBeVisible();
  // Staging and marts are on one canvas; there is no lineage view.
  await expect(
    model.getByRole("button", { name: "Pin stg_crm__accounts" }),
  ).toBeVisible();
  await expect(
    model.getByRole("button", { name: "Pin dim_accounts" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Lineage" })).toHaveCount(0);

  // Touching a line explains it in a tooltip: cardinality, direction and where it is declared.
  // (a point just outside a card, where nothing covers the line)
  const line = model.locator("path[pointer-events=stroke]").first();
  await line.scrollIntoViewIfNeeded();
  const at = await line.evaluate((el: SVGPathElement) => {
    const pt = el.getPointAtLength(14).matrixTransform(el.getScreenCTM()!);
    return { x: pt.x, y: pt.y };
  });
  await page.mouse.move(at.x, at.y);
  const tip = page.getByRole("tooltip");
  await expect(tip).toContainText(/many to one|one to one|many to many/i);
  await expect(tip).toContainText("points to");
  await expect(tip).toContainText("Declared in");
  await page.mouse.move(2, 2);
  await expect(tip).toHaveCount(0);

  // Clicking a table pins it: the highlight stays while the pointer goes elsewhere.
  await model.getByRole("button", { name: "Pin dim_reps" }).click();
  await expect(
    model.getByRole("heading", { name: "dim_reps", level: 2 }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#model\/dim_reps$/);
  await model.getByRole("button", { name: "Pin dim_accounts" }).hover();
  await expect(
    model.getByRole("heading", { name: "dim_reps", level: 2 }),
  ).toBeVisible();
  await expect(
    model.getByRole("complementary", { name: "About dim_reps" }),
  ).toBeVisible();
  // Clicking the pinned table again lets go; so does Esc.
  await model.getByRole("button", { name: "dim_reps, pinned" }).click();
  await expect(whole).toBeVisible();
  await expect(page).toHaveURL(/#model$/);
  await model.getByRole("button", { name: "Pin dim_reps" }).click();
  await page.keyboard.press("Escape");
  await expect(whole).toBeVisible();

  // Expand fills the screen, with the same view; Esc leaves it.
  await model.getByRole("button", { name: "Expand to full screen" }).click();
  const box = await model.boundingBox();
  const view = page.viewportSize()!;
  expect(box!.width).toBeGreaterThanOrEqual(view.width - 1);
  expect(box!.height).toBeGreaterThanOrEqual(view.height - 1);
  await expect(
    model.getByRole("button", { name: "Pin dim_accounts" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    model.getByRole("button", { name: "Expand to full screen" }),
  ).toBeVisible();

  // Dictionary: a table opened by selecting it closes by selecting it again.
  await page.getByRole("tab", { name: "Data dictionary" }).click();
  const summary = page.locator("#dict-dim_reps summary");
  await summary.click();
  await expect(page.locator("#dict-dim_reps")).toHaveJSProperty("open", true);
  await summary.click();
  await expect(page.locator("#dict-dim_reps")).toHaveJSProperty("open", false);
  expect(errors).toEqual([]);
});

test("docs: the model zooms and pans, inside a safe range", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/docs");
  const model = page.getByRole("region", { name: "Data model" });
  const zoomIn = model.getByRole("button", { name: "Zoom in" });
  const zoomOut = model.getByRole("button", { name: "Zoom out" });
  const reset = model.getByRole("button", { name: "Reset zoom" });
  const percent = async () => parseInt((await reset.textContent())!, 10);

  const start = await percent();
  await zoomIn.click();
  expect(await percent()).toBeGreaterThan(start);

  // Zooming in stops at a maximum.
  for (let i = 0; i < 12; i++)
    if (await zoomIn.isEnabled()) await zoomIn.click();
  await expect(zoomIn).toBeDisabled();
  expect(await percent()).toBeLessThanOrEqual(150);

  // Zooming out stops where the whole model just fits the window.
  for (let i = 0; i < 30; i++)
    if (await zoomOut.isEnabled()) await zoomOut.click();
  await expect(zoomOut).toBeDisabled();
  const smallest = await percent();
  expect(smallest).toBeGreaterThanOrEqual(15);
  const svg = model.locator("svg[aria-label='Model relationships']");
  const fit = await svg.boundingBox();
  const area = await model.locator("div.overflow-auto").first().boundingBox();
  expect(fit!.height).toBeLessThanOrEqual(area!.height);

  // Reset returns to the start; a pinch (Ctrl + wheel) zooms in, and is bounded too.
  await reset.click();
  expect(await percent()).toBe(start);
  await page.mouse.move(700, 500);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await expect.poll(percent).toBeGreaterThan(start);
  for (let i = 0; i < 20; i++) {
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -600);
    await page.keyboard.up("Control");
  }
  await expect.poll(percent).toBeLessThanOrEqual(150);

  // Dragging the empty canvas moves it, and does not count as a click that lets go of a pin.
  await reset.click();
  await model.getByRole("button", { name: "Pin dim_reps" }).click();
  await zoomIn.click();
  const scroller = model.locator("div.overflow-auto").first();
  const before = await scroller.evaluate((el) => el.scrollLeft);
  const edge = (await scroller.boundingBox())!;
  await page.mouse.move(edge.x + 8, edge.y + 8); // the empty margin around the picture
  await page.mouse.down();
  await page.mouse.move(edge.x + 68, edge.y + 8, { steps: 5 });
  await page.mouse.up();
  expect(await scroller.evaluate((el) => el.scrollLeft)).not.toBe(before);
  await expect(
    model.getByRole("button", { name: "dim_reps, pinned" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("docs: the side panel can be widened by dragging, on the page and full screen", async ({
  page,
}) => {
  const errors = watchConsole(page);
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto("/docs");
  const model = page.getByRole("region", { name: "Data model" });
  const side = model.getByRole("complementary");
  const handle = model.getByRole("separator", {
    name: "Resize the side panel",
  });
  const width = async () => (await side.boundingBox())!.width;
  const drag = async (dx: number) => {
    const h = (await handle.boundingBox())!;
    const y = h.y + h.height / 2;
    await page.mouse.move(h.x + h.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + dx, y, { steps: 6 });
    await page.mouse.up();
  };

  const start = await width();
  await drag(-200);
  expect(await width()).toBeGreaterThan(start + 150);

  // It stops before it takes over the canvas, and before it gets too narrow to read.
  await drag(-2000);
  const total = (await model.boundingBox())!.width;
  expect(await width()).toBeLessThanOrEqual(total * 0.7 + 1);
  await drag(4000);
  expect(await width()).toBeGreaterThanOrEqual(259);

  // Double-click puts it back; the keyboard works too.
  await handle.dblclick();
  expect(Math.round(await width())).toBeGreaterThanOrEqual(start - 2);
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  expect(await width()).toBeGreaterThan(start + 20);

  // The width is kept in full screen, and can be changed there too.
  await model.getByRole("button", { name: "Expand to full screen" }).click();
  const kept = await width();
  await drag(-150);
  expect(await width()).toBeGreaterThan(kept + 100);
  expect(errors).toEqual([]);
});

test("the tab title names the page and the dashboard, and the link preview is set", async ({
  page,
}) => {
  await page.goto("/forecast");
  await expect(page).toHaveTitle("Forecast · SendFast RevOps Dashboard");
  await page.goto("/docs");
  await expect(page).toHaveTitle("Documentation · SendFast RevOps Dashboard");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/og-image\.png$/,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );
});

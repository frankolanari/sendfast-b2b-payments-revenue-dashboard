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

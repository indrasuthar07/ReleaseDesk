import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) =>
    dialog.type() === "prompt"
      ? dialog.accept("Renamed release")
      : dialog.accept(),
  );
  await page.goto("/");
});
async function example(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /Dooriyan Song/ }).click();
  await expect(page.getByText("Demo example", { exact: true })).toBeVisible();
}

test("demo, edits, selection, preview, export, save and history survive reload", async ({
  page,
}) => {
  await example(page);
  await page
    .getByRole("textbox", { name: "Title 2", exact: true })
    .fill("A title edited by the studio");
  await page
    .getByRole("button", { name: "Select title 2", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "YouTube description", exact: true })
    .fill("An edited description with our own voice.");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A title edited by the studio" }),
  ).toBeVisible();
  await expect(
    page.getByText("An edited description with our own voice.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Release saved");
  await page.getByText("Export", { exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .json" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("dooriyan-release-kit.json");
  const stream = await download.createReadStream();
  let content = "";
  for await (const chunk of stream!) content += chunk.toString();
  expect(JSON.parse(content).kit.description).toBe(
    "An edited description with our own voice.",
  );
  await page.reload();
  await page
    .getByRole("complementary", { name: "Release history" })
    .getByRole("button", { name: /Dooriyan Song ·/ })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title 2", exact: true }),
  ).toHaveValue("A title edited by the studio");
  await expect(
    page.getByRole("button", { name: "Select title 2", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Actions for Dooriyan").click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Dooriyan \(copy\) Song/ }),
  ).toBeVisible();
  await page.getByLabel("Actions for Dooriyan (copy)").click();
  await page
    .getByRole("button", { name: "Rename", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: /Renamed release Song/ }),
  ).toBeVisible();
  await page.getByLabel("Actions for Renamed release").click();
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: /Renamed release Song/ }),
  ).toHaveCount(0);
});

test("copy uses edited text and demo regeneration is honest", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await example(page);
  await page
    .getByRole("textbox", { name: "Title 1", exact: true })
    .fill("Edited clipboard title");
  await page.getByRole("button", { name: "Copy title 1", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Edited clipboard title",
  );
  await page
    .getByRole("button", {
      name: "Regenerate YouTube description",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Regenerate section", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "prepared demo example",
  );
});

test("failed generation preserves brief and existing content", async ({
  page,
}) => {
  await example(page);
  const initial = await page
    .getByRole("textbox", { name: "Title 1", exact: true })
    .inputValue();
  await page.route("**/api/generate", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error: {
          code: "NOT_CONFIGURED",
          message: "Live generation is not configured.",
        },
      }),
    }),
  );
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "not configured",
  );
  await page.screenshot({
    path: "test-results/screenshots/error.png",
    fullPage: true,
  });
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toHaveValue(initial);
  await expect(page.getByLabel(/Creative concept/)).toHaveValue(
    /emotional Hindi indie/,
  );
});

test("invalid form input does not submit", async ({ page }) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/generate")) requests++;
  });
  await page.getByLabel(/Creative concept/).fill("short");
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  expect(requests).toBe(0);
});

test("live regeneration preserves unrelated edits and supports undo", async ({
  page,
}) => {
  const { loadDemo } = await import("../../src/lib/demo");
  const kit = loadDemo(0).kit;
  await page.route("**/api/generate", (route) =>
    route.fulfill({ json: { success: true, data: kit } }),
  );
  await page
    .getByLabel(/Creative concept/)
    .fill("A quiet song about finding a way home.");
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  await expect(page.getByText("AI draft", { exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Title 1", exact: true })
    .fill("Keep this title edit");
  const oldDescription = await page
    .getByRole("textbox", { name: "YouTube description", exact: true })
    .inputValue();
  await page.route("**/api/regenerate", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({
      json: {
        success: true,
        data: { section: "description", value: "A shorter new description." },
      },
    });
  });
  await page
    .getByRole("button", {
      name: "Regenerate YouTube description",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Regenerate section", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "YouTube description", exact: true }),
  ).toHaveValue("A shorter new description.");
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toHaveValue("Keep this title edit");
  await page
    .getByRole("button", {
      name: "Undo YouTube description regeneration",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("textbox", { name: "YouTube description", exact: true }),
  ).toHaveValue(oldDescription);
});

test("title regeneration undo restores the preferred title", async ({
  page,
}) => {
  const { loadDemo } = await import("../../src/lib/demo");
  const kit = loadDemo(0).kit;
  await page.route("**/api/generate", (route) =>
    route.fulfill({ json: { success: true, data: kit } }),
  );
  await page
    .getByLabel(/Creative concept/)
    .fill("A song about finding a way home.");
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Select title 3", exact: true })
    .click();
  await page.route("**/api/regenerate", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { section: "titles", value: loadDemo(1).kit.titles },
      },
    }),
  );
  await page
    .getByRole("button", { name: "Regenerate YouTube titles", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Regenerate section", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toHaveValue(/The Last Light/);
  await page
    .getByRole("button", {
      name: "Undo YouTube titles regeneration",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Select title 3", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("switching and reopening a release ignores a stale regeneration", async ({
  page,
}) => {
  const { loadDemo } = await import("../../src/lib/demo");
  await page.route("**/api/generate", (route) =>
    route.fulfill({ json: { success: true, data: loadDemo(0).kit } }),
  );
  await page.getByLabel("Release name", { exact: true }).fill("Request race");
  await page
    .getByLabel(/Creative concept/)
    .fill("A song about finding a way home.");
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const before = await page
    .getByRole("textbox", { name: "YouTube description", exact: true })
    .inputValue();
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/regenerate", async (route) => {
    await gate;
    await route.fulfill({
      json: {
        success: true,
        data: {
          section: "description",
          value: "Stale response that should be ignored.",
        },
      },
    });
  });
  await page
    .getByRole("button", {
      name: "Regenerate YouTube description",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Regenerate section", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "YouTube description", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "New release", exact: true }).click();
  await page.getByRole("button", { name: /Request race Song/ }).click();
  const response = page.waitForResponse("**/api/regenerate");
  finish();
  await response;
  await expect(
    page.getByRole("textbox", { name: "YouTube description", exact: true }),
  ).toHaveValue(before);
});

test("corrupt history is retained and storage errors are actionable", async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem("releasedesk.history.v1", "not-json"),
  );
  await page.reload();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Existing data has been kept",
  );
  expect(
    await page.evaluate(() => localStorage.getItem("releasedesk.history.v1")),
  ).toBe("not-json");
  await example(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Release saved");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("releasedesk.history.v1")!).releases
          .length,
    ),
  ).toBe(1);
});

test("loading preserves content and disables replacement edits until completion", async ({
  page,
}) => {
  await example(page);
  const { loadDemo } = await import("../../src/lib/demo");
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/generate", async (route) => {
    await gate;
    await route.fulfill({ json: { success: true, data: loadDemo(1).kit } });
  });
  await page
    .getByRole("button", { name: "Generate release kit", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toHaveValue(/Dooriyan/);
  await page.screenshot({
    path: "test-results/screenshots/loading.png",
    fullPage: true,
  });
  finish();
  await expect(
    page.getByRole("textbox", { name: "Title 1", exact: true }),
  ).toHaveValue(/The Last Light/);
});

test("keyboard focus and mobile history remain accessible", async ({
  page,
}) => {
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to workspace" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page.setViewportSize({ width: 375, height: 900 });
  await example(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Open history", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Dooriyan Song ·/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close history", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Close history", exact: true }),
  ).toBeHidden();
});

for (const width of [375, 768, 1024, 1440])
  test(`workspace fits ${width}px and captures actual UI`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await expect(
      page.getByRole("heading", { name: "Prepare your next release." }),
    ).toBeVisible();
    await page.screenshot({
      path: `test-results/screenshots/empty-${width}.png`,
      fullPage: true,
    });
    await example(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/screenshots/demo-${width}.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await page.screenshot({
      path: `test-results/screenshots/preview-${width}.png`,
      fullPage: true,
    });
  });

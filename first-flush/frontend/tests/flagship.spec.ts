import { test, expect } from "@playwright/test";
async function login(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: /^Administrator/ }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test("Editorial solutions are keyboard operable and public planning updates valid capacity", async ({
  page,
}) => {
  await page.goto("/features");
  const tab = page.getByRole("tab", { name: /Daily Monitoring/ });
  await tab.scrollIntoViewIfNeeded();
  await tab.focus();
  await tab.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: /Forecast-Based Prevention/ }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: /Unexpected Rainfall Response/ }).click();
  await expect(
    page.getByRole("heading", { name: "Safety hold", exact: true }),
  ).toBeVisible();
  const slider = page.getByRole("slider", {
    name: "Public scenario arrival window",
  });
  await slider.fill("30");
  await expect(page.locator(".preview-window-facts")).toContainText(
    "0 feasible sites",
  );
  await slider.fill("360");
  await expect(page.locator(".preview-window-facts")).toContainText(
    "5 feasible sites",
  );
  await expect(page.locator(".preview-track button")).toHaveCount(5);
});

test("District layers preserve graph, camera overrides, fullscreen, and six-stage story", async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page);
  await page.goto("/digital-twin");
  await page
    .getByRole("button", { name: "Network Topology", exact: true })
    .click();
  await expect(page.locator(".atlas-topology svg")).toBeVisible();
  await expect(
    page.locator(".atlas-topology svg g[role='button']"),
  ).toHaveCount(7);
  await expect(
    page.locator('.atlas-topology svg path[marker-end="url(#atlas-arrow)"]'),
  ).toHaveCount(6);
  await page
    .getByRole("button", { name: "3D Environment", exact: true })
    .click();
  const canvas = page.locator(".atlas-district canvas");
  await expect(canvas).toBeVisible({ timeout: 45000 });
  await expect(page.locator(".atlas-district .district-label")).toHaveCount(7, {
    timeout: 45000,
  });
  for (const sw of [
    "Conceptual drain network",
    "Risk colors",
    "Flow direction",
  ]) {
    const toggle = page.getByRole("switch", { name: sw, exact: true });
    await expect(toggle).toBeChecked();
  }
  await page
    .locator(".atlas-district .district-label")
    .filter({ hasText: "DR-004" })
    .click();
  await expect(page.locator(".atlas-details h2")).toHaveText("Worli Market Nala");
  await expect(
    page.getByRole("link", { name: /Open Daily Monitoring/ }),
  ).toHaveAttribute("href", "/daily-monitoring?station=MUM-DR-004");
  await page.getByRole("button", { name: "Outfall", exact: true }).click();
  await page.getByRole("button", { name: "Junction", exact: true }).click();
  await page.getByRole("button", { name: "Reset camera", exact: true }).click();
  await page.getByRole("button", { name: "Pause animation", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume animation", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume animation", exact: true }).click();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await expect(
    page
      .getByRole("button", { name: /Exit fullscreen/i })
      .or(page.getByRole("status").filter({ hasText: /Fullscreen is unavailable/i })),
  ).toBeVisible();
  const exitFs = page.getByRole("button", { name: /Exit fullscreen/i });
  if (await exitFs.isVisible().catch(() => false)) {
    await exitFs.click();
  }
  await page.getByRole("button", { name: "Guided story", exact: true }).click();
  for (let i = 1; i <= 6; i++) {
    await expect(page.locator(".atlas-guide")).toContainText(
      `GUIDED STORY / ${i} OF 6`,
    );
    if (i < 6) {
      await page.getByRole("button", { name: "Next", exact: true }).click();
    }
  }
  await expect(
    page.getByRole("link", { name: /Open RainClock/i }),
  ).toHaveAttribute("href", "/rainclock");
  await page.getByRole("button", { name: "Exit guided story", exact: true }).click();
  await page.goto("/daily-monitoring?station=MUM-DR-004");
  await expect(page.getByText("Records for")).toContainText("MUM-DR-004");
  const stationCells = page.locator('td[data-label="Station"]');
  for (const cell of await stationCells.all())
    await expect(cell).toContainText("MUM-DR-004");
  await page.getByRole("link", { name: "Show all stations" }).click();
  await expect(page).toHaveURL(/\/daily-monitoring$/);
});

test("Mobile 3D keeps station labels separate and all controls reachable", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/digital-twin");
  await page.getByRole("button", { name: "3D Environment", exact: true }).click();
  const canvas = page.locator(".atlas-district canvas");
  await expect(canvas).toBeVisible({ timeout: 45000 });
  const stage = page.locator(".atlas-district");
  await stage.scrollIntoViewIfNeeded();
  const labels = page.locator(".atlas-district .district-label");
  await expect(labels).toHaveCount(7, { timeout: 45000 });
  await page.waitForTimeout(1500);
  const bounds = await stage.boundingBox();
  if (!bounds) throw new Error("Missing mobile 3D stage");
  const boxes = [];
  for (const label of await labels.all()) {
    const text = (await label.innerText()).replace(/\s+/g, " ").trim();
    const box = await label.boundingBox();
    if (!box) throw new Error(`Missing station label: ${text}`);
    expect(box.x, `${text} x`).toBeGreaterThanOrEqual(bounds.x);
    expect(box.x + box.width, `${text} right`).toBeLessThanOrEqual(bounds.x + bounds.width + 2);
    boxes.push({ text, ...box });
  }
  for (let a = 0; a < boxes.length; a++) {
    for (let b = a + 1; b < boxes.length; b++) {
      const x = boxes[a];
      const y = boxes[b];
      const overlaps =
        x.x < y.x + y.width &&
        x.x + x.width > y.x &&
        x.y < y.y + y.height &&
        x.y + x.height > y.y;
      expect(
        overlaps,
        `Labels overlap (${x.text} vs ${y.text}): ${JSON.stringify(x)} vs ${JSON.stringify(y)}; stage=${JSON.stringify(bounds)}`,
      ).toBe(false);
    }
  }
  await page.getByRole("button", { name: "Guided story", exact: true }).click();
  await expect(page.locator(".atlas-guide")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("RainClock map and assignment inspector share the selected API location", async ({ page }) => {
  await login(page);
  await page.goto("/rainclock");
  const planner = page.locator(".planner-spatial");
  await expect(planner.locator(".atlas-maplibre canvas")).toBeVisible({ timeout: 20_000 });
  await expect(planner.locator(".atlas-marker-host")).toHaveCount(7, { timeout: 20_000 });
  await planner.getByRole("button", { name: "DR-002", exact: true }).click();
  await expect(planner.locator("h2")).toHaveText("Santacruz West Culvert");
  await expect(planner.locator(".atlas-marker.is-selected .atlas-marker-label")).toContainText("DR-002");
  await page.waitForTimeout(800);
  const zoomOut = planner.locator(".maplibregl-ctrl-zoom-out");
  if (await zoomOut.isVisible().catch(() => false)) {
    await zoomOut.click();
  }
  await planner.getByTitle("Select Worli Market Nala", { exact: true }).click();
  await expect(planner.getByRole("button", { name: "DR-004", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(planner.locator("h2")).toHaveText("Worli Market Nala");
});

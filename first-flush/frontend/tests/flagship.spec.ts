import { test, expect } from "@playwright/test";
async function login(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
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
    .getByRole("button", { name: "3D Environment", exact: true })
    .click();
  const canvas = page.locator(
    '[data-testid="catchment-3d-canvas-wrap"] canvas',
  );
  await expect(canvas).toHaveAttribute("data-facade-ready", "true", {
    timeout: 45000,
  });
  await expect(page.locator(".district-label")).toHaveCount(7);
  const edges = JSON.parse(
    (await canvas.getAttribute("data-network-edges")) || "[]",
  );
  expect(edges).toEqual([
    "loc-001->junc-001",
    "loc-002->junc-001",
    "loc-003->junc-001",
    "loc-004->outfall-001",
    "loc-005->outfall-001",
    "junc-001->loc-005",
  ]);
  for (const layer of [
    "Environmental View",
    "Infrastructure View",
    "Risk Intelligence",
  ]) {
    await page.getByRole("button", { name: layer, exact: true }).click();
    await expect(
      page.getByRole("button", { name: layer, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.locator(".district-label").filter({ hasText: "DR-004" }).click();
  await expect(page.getByRole("link", { name: "Open Station Field Logs" })).toHaveAttribute("href", "/daily-monitoring?station=MUM-DR-004");
  await page.getByRole("button", { name: "View Outfall", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Conceptual Bay Outfall/ }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset Camera", exact: true }).click();
  await page.waitForTimeout(1600);
  const before = await canvas.getAttribute("data-camera");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas missing");
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.58, {
    steps: 12,
  });
  await page.mouse.up();
  await expect.poll(() => canvas.getAttribute("data-camera")).not.toBe(before);
  await page
    .getByRole("button", { name: "Pause Animation", exact: true })
    .click();
  await page.waitForTimeout(200);
  const paused = await canvas.getAttribute("data-camera");
  await page.waitForTimeout(500);
  expect(await canvas.getAttribute("data-camera")).toBe(paused);
  await page
    .getByRole("button", { name: "Play Animation", exact: true })
    .click();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Exit Fullscreen", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Exit Fullscreen", exact: true })
    .click();
  await page.getByRole("button", { name: "Guided Story", exact: true }).click();
  for (let i = 1; i <= 6; i++) {
    await expect(page.getByTestId("guided-story-card")).toHaveAttribute(
      "aria-label",
      `Guided sequence step ${i} of 6`,
    );
    if (i < 6)
      await page
        .getByRole("button", { name: "Next Step", exact: true })
        .click();
  }
  await expect(page.getByTestId("guided-story-card")).toContainText(
    "Verify the recovery",
  );
  await page
    .getByRole("button", { name: "Finish Walkthrough", exact: true })
    .click();
  await page.goto("/daily-monitoring?station=MUM-DR-004");
  await expect(page.getByText("Records for")).toContainText("MUM-DR-004");
  const stationCells = page.locator('td[data-label="Station"]');
  for (const cell of await stationCells.all()) await expect(cell).toContainText("MUM-DR-004");
  await page.getByRole("link", { name: "Show all stations" }).click();
  await expect(page).toHaveURL(/\/daily-monitoring$/);
});

test("Mobile 3D keeps station labels separate and all controls reachable", async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/digital-twin");
  await page.getByRole("button", { name: "3D Environment", exact: true }).click();
  const canvas = page.locator('[data-testid="catchment-3d-canvas-wrap"] canvas');
  await expect(canvas).toHaveAttribute("data-facade-ready", "true", { timeout: 45000 });
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(3000);
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("Missing mobile canvas");
  const labels = page.locator(".district-label");
  await expect(labels).toHaveCount(7);
  const boxes = [];
  for (const label of await labels.all()) {
    const box = await label.boundingBox();
    if (!box) throw new Error("Missing station label");
    expect(box.x).toBeGreaterThanOrEqual(bounds.x);
    expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    boxes.push(box);
  }
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
    const x = boxes[a], y = boxes[b];
    expect(x.x < y.x + y.width && x.x + x.width > y.x && x.y < y.y + y.height && x.y + x.height > y.y).toBe(false);
  }
  for (const control of await page.locator(".district-controls button").all()) {
    const box = await control.boundingBox();
    if (!box) throw new Error("Missing mobile control");
    expect(box.x).toBeGreaterThanOrEqual(12);
    expect(box.x + box.width).toBeLessThanOrEqual(378);
  }
  await page.getByRole("button", { name: "Risk Intelligence", exact: true }).click();
  await page.getByRole("button", { name: "Guided Story", exact: true }).click();
  await expect(page.getByTestId("guided-story-card")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("RainClock map and assignment inspector share the selected API location", async ({ page }) => {
  await login(page);
  await page.goto("/rainclock");
  const planner = page.locator(".planner-spatial");
  await planner.getByRole("button", { name: "DR-002", exact: true }).click();
  await expect(planner.locator("h2")).toHaveText("Santacruz West Culvert");
  await expect(planner.locator(".twin-node.selected")).toContainText("MUM-DR-002");
  await page.waitForTimeout(1000);
  for (let i = 0; i < 3; i++) await planner.locator(".leaflet-control-zoom-out").click();
  await planner.getByTitle("Select Worli Market Nala", { exact: true }).click();
  await expect(planner.getByRole("button", { name: "DR-004", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(planner.locator("h2")).toHaveText("Worli Market Nala");
});

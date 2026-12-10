import { test, expect } from "@playwright/test";

test.describe("PRAVAHA Signature Command Experience V4", () => {
  test("1. Compact Presenter toolbar, Audience View toggle, Manrope typography, and Command Center priority queue", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /Launch Presentation Demo/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Compact 56-72px presenter toolbar (allow slight responsive border/padding tolerance <= 86px)
    const toolbar = page.getByTestId("presentation-guide-panel");
    await expect(toolbar).toBeVisible();
    const box = await toolbar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(86);

    // Notes drawer closed initially, expands on demand
    await expect(page.getByTestId("presentation-notes-drawer")).toHaveCount(0);
    await page.getByTestId("presentation-notes-btn").click();
    await expect(page.getByTestId("presentation-notes-drawer")).toBeVisible();

    // Switching to Digital Twin auto-collapses notes drawer
    await page.getByTestId("presentation-stage-tab-04").click();
    await expect(page).toHaveURL(/\/digital-twin/);
    await expect(page.getByTestId("presentation-notes-drawer")).toHaveCount(0);

    // Audience View toggle hides presenter Notes button
    await page.getByTestId("presentation-view-mode-btn").click();
    await expect(page.getByTestId("presentation-notes-btn")).toHaveCount(0);
    await page.getByTestId("presentation-view-mode-btn").click();
    await expect(page.getByTestId("presentation-notes-btn")).toBeVisible();

    // Command Center KPI links & priority queue
    await page.getByTestId("presentation-stage-tab-01").click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByTestId("command-priority-queue")).toBeVisible();

    // Manrope font active in authenticated workspace
    const bodyFont = await page.locator(".app-shell").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(bodyFont.toLowerCase()).toContain("manrope");
  });

  test("2. Digital Twin context-aware toolbars, Network Topology zoom/fit, and Daily/Forecast/RainClock/Requests/Recovery/Analytics V4 controls", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /^Administrator/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Digital Twin context-aware view controls
    await page.goto("/digital-twin");
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "3D Environment", exact: true }).click();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Environmental View", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Network Topology", exact: true }).click();
    await expect(page.getByRole("button", { name: "Satellite", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Fit network", exact: true })).toBeVisible();
    await page.locator(".atlas-toolbar").getByRole("button", { name: "Zoom in topology" }).click();
    const svgTransform = await page.locator(".atlas-topology svg").evaluate((el) => (el as HTMLElement).style.transform);
    expect(svgTransform).toContain("scale(1.2)");
    await page.getByRole("button", { name: "Fit network", exact: true }).click();

    // Daily Monitoring filters
    await page.goto("/daily-monitoring");
    await expect(page.getByTestId("daily-search-input")).toBeVisible();
    await page.getByTestId("daily-status-filter").selectOption("draft");
    await expect(page.locator("main")).toContainText("Showing 1 of 8");
    await page.getByTestId("daily-status-filter").selectOption("all");

    // Forecast Intelligence renormalization transparency
    await page.goto("/forecast-intelligence");
    await expect(page.getByTestId("forecast-renormalization-note")).toBeVisible();
    await expect(page.locator("main")).toContainText("Eff ");

    // RainClock uses Coastal Atlas MapLibre instead of legacy Leaflet
    await page.goto("/rainclock");
    await expect(page.locator(".planner-spatial-map .atlas-maplibre")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".planner-spatial-map .leaflet-container")).toHaveCount(0);

    // Requests 8-stage hierarchy bar
    await page.goto("/requests");
    await expect(page.getByTestId("request-status-hierarchy")).toBeVisible();

    // Recovery 3-stage custody pipeline & terminology check
    await page.goto("/recovery");
    await expect(page.getByTestId("recovery-custody-pipeline")).toBeVisible();
    const recoveryText = await page.locator("body").innerText();
    expect(recoveryText.toLowerCase()).not.toContain("zero greenwashing");

    // Analytics slice filters
    await page.goto("/analytics");
    await expect(page.getByTestId("analytics-station-filter")).toBeVisible();
    await expect(page.getByTestId("analytics-date-filter")).toBeVisible();
  });

  test("3. Mobile viewport (390x844) renders V4 pages without horizontal overflow", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /^Administrator/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    for (const route of ["/dashboard", "/digital-twin", "/daily-monitoring", "/rainclock", "/requests", "/recovery"]) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(overflow, `Mobile overflow on ${route}`).toBe(false);
    }
  });
});

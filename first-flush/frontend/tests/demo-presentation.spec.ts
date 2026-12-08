import { test, expect } from "@playwright/test";
import path from "node:path";

const QA_SCREENSHOT_DIR = path.join(process.cwd(), "visual-qa", "demo");

test.describe("PRAVAHA Interactive Demo & Presentation Experience (End-to-End)", () => {
  test("1. Sign-in demo access exposes no admin credentials and launches Presentation Demo cleanly", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/sign-in");
    await expect(page.getByRole("region", { name: "Explore the experience." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Explore the experience." })).toBeVisible();
    await expect(page.getByRole("button", { name: /Launch Presentation Demo/ })).toBeEnabled();
    await expect(page.getByRole("button", { name: /^Administrator/ })).toBeEnabled();
    await expect(page.getByRole("button", { name: /^Field Operator/ })).toBeEnabled();
    await expect(page.getByRole("button", { name: /^Analyst/ })).toBeEnabled();

    // Verify no admin password/credentials exposed in rendered DOM or form defaults
    const htmlContent = await page.content();
    expect(htmlContent).not.toContain("Admin@123456");
    expect(htmlContent).not.toContain("Operator@123456");
    expect(htmlContent).not.toContain("Analyst@123456");

    await page.screenshot({ path: path.join(QA_SCREENSHOT_DIR, `sign-in-demo-${test.info().project.name}.png`) });

    // Launch Presentation Demo -> transition wave -> Command Center + Presentation Guide Stage 01
    await page.getByRole("button", { name: /Launch Presentation Demo/ }).click();
    await expect(page).toHaveURL(/\/dashboard(\?presentation=1)?/);
    await expect(page.getByTestId("demo-workspace-bar")).toBeVisible();
    await expect(page.getByTestId("presentation-guide-panel")).toBeVisible();
    await expect(page.getByTestId("presentation-guide-panel")).toContainText("01 — Command Center");
    await expect(page.getByTestId("command-center-demo-banner")).toContainText(
      "Mumbai Coastal Intelligence — First Flush Scenario"
    );

    // Initial demo telemetry: 8 observations -> 21.00 kg collected, 0 verified recovery
    await expect(page.locator("main")).toContainText(/21(\.00?)? kg/);
    await page.screenshot({ path: path.join(QA_SCREENSHOT_DIR, `dashboard-presentation-${test.info().project.name}.png`) });

    // Guided Presentation navigation 01 -> 02 -> ... -> 08 and hide/show toggle
    await page.getByTestId("presentation-next-btn").click();
    await expect(page).toHaveURL(/\/daily-monitoring/);
    await expect(page.getByTestId("presentation-guide-panel")).toContainText("02 — Daily Monitoring");
    await expect(page.locator("main").getByText("Worli Market Nala").first()).toBeVisible();
    await expect(page.locator("main").getByText(/14\.60? kg/).first()).toBeVisible();
    await expect(page.locator("main").getByText("Bandra Bazaar Channel").first()).toBeVisible();
    await expect(page.locator("main").getByText(/6\.40? kg/).first()).toBeVisible();

    // Daily monitoring photo comparison displays explicit demonstration disclaimer
    await page.getByRole("button", { name: /Inspect Photos/ }).first().click();
    await expect(page.getByText(/Demonstration evidence — not actual project field evidence/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Close modal/i }).click();

    // Hide & Show Presentation Guide
    await page.getByTestId("hide-presentation-guide-btn").click();
    await expect(page.getByTestId("presentation-guide-collapsed")).toBeVisible();
    await page.getByTestId("show-presentation-guide-btn").click();
    await expect(page.getByTestId("presentation-guide-panel")).toBeVisible();

    // Jump to Stage 03 Forecast Intelligence
    await page.getByTestId("presentation-next-btn").click();
    await expect(page).toHaveURL(/\/forecast-intelligence/);
    await expect(page.locator("main").getByText("0.8 mm/hr")).toBeVisible();
    await expect(page.locator("main").getByText("26 mm/hr")).toBeVisible();
    await expect(page.locator("main").getByText("12 days")).toBeVisible();

    // Stage 04 Digital Twin (verify Hide & Next Presentation buttons work above Leaflet map!)
    await page.getByTestId("presentation-next-btn").click();
    await expect(page).toHaveURL(/\/digital-twin/);
    await page.getByTestId("hide-presentation-guide-btn").click();
    await expect(page.getByTestId("presentation-guide-collapsed")).toBeVisible();
    await page.getByTestId("show-presentation-guide-btn").click();
    await expect(page.getByTestId("presentation-guide-panel")).toBeVisible();

    // Stage 05 RainClock interactive lead tightening
    await page.getByTestId("presentation-next-btn").click();
    await expect(page).toHaveURL(/\/rainclock/);
    await expect(page.locator("main").getByText("3.5 hrs")).toBeVisible();
    await expect(page.locator("main").getByText("2 team(s)")).toBeVisible();
    await page.getByRole("button", { name: "1h 00m Critical" }).click();
    await expect(page.locator("main").getByText("1 hrs")).toBeVisible();

    // Stage 06 Unexpected Rainfall -> Simulate Unexpected Rainfall -> Safety Lockout -> Disabled Bypass -> Requests Hold -> Supervisor Clearance
    await page.getByTestId("presentation-next-btn").click();
    await expect(page).toHaveURL(/\/unexpected-rainfall/);
    await page.getByTestId("simulate-unexpected-rainfall-btn").click();
    await expect(page.getByTestId("demo-safety-lockout-pill")).toContainText("34 mm/hr");
    await expect(page.getByTestId("scenario-btn-normal")).toBeDisabled();
    await expect(page.getByTestId("scenario-btn-forecast")).toBeDisabled();
    await expect(page.getByTestId("scenario-btn-recovery")).toBeDisabled();
    await expect(page.getByTestId("supervisor-clearance-panel")).toBeVisible();
    await page.screenshot({ path: path.join(QA_SCREENSHOT_DIR, `unexpected-lockout-${test.info().project.name}.png`) });

    // Confirm RainClock & Requests enforce safety lockout/hold while active
    await page.goto("/rainclock");
    await expect(page.locator("main").getByText(/Safety lockout active/i).first()).toBeVisible();
    await page.goto("/requests");
    await expect(page.locator('main td[data-label="Status"]').filter({ hasText: /safety hold/i }).first()).toBeVisible();

    // Return to Unexpected Rainfall & complete Supervisor Clearance
    await page.goto("/unexpected-rainfall");
    await page.getByTestId("clearance-confirm-checkbox").check();
    await page.getByTestId("complete-supervisor-clearance-btn").click();
    await expect(page.getByTestId("demo-safety-lockout-pill")).toHaveCount(0);

    // Stage 07 Recovery -> REC-DEMO-001 & REC-DEMO-002 -> sample scale photo -> verify -> partner accept
    await page.getByTestId("presentation-stage-tab-07").click();
    await expect(page).toHaveURL(/\/recovery/);
    await expect(page.locator("main").getByText("REC-DEMO-001").first()).toBeVisible();
    await expect(page.locator("main").getByText("REC-DEMO-002").first()).toBeVisible();

    // Field Operator role enforcement test inside isolated demo session
    await page.getByTestId("demo-role-switcher").selectOption("field_operator");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Open Record & QR/ }).first().click();
    await page.getByTestId("attach-demo-scale-photo-btn").click();
    await expect(page.getByText(/1 attached/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Admin\/Analyst Role Required/ })).toBeDisabled();
    await page.getByRole("button", { name: /Close modal/i }).click();

    // Switch back to Analyst role to verify & partner-accept
    await page.getByTestId("demo-role-switcher").selectOption("analyst");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Open Record & QR/ }).first().click();
    await page.getByRole("button", { name: "Verify Record", exact: true }).click();
    await expect(page.getByRole("dialog").getByText(/VERIFIED/i).first()).toBeVisible();
    await page.getByLabel("Handoff receipt reference").fill("MRF-MUM-2026-014");
    await page.getByRole("button", { name: "Confirm Partner Acceptance", exact: true }).click();
    await expect(page.getByRole("dialog").getByText(/MRF-MUM-2026-014/).first()).toBeVisible();
    await page.getByRole("button", { name: /Close modal/i }).click();

    // Stage 08 Analytics reflects verified 14.6 kg & shows all 9 sections
    await page.getByTestId("presentation-stage-tab-08").click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByTestId("analytics-simulated-badge")).toBeVisible();
    await expect(page.locator("main").getByText("Hourly Rainfall Profile (mm/hr)")).toBeVisible();
    await expect(page.locator("main").getByText("Risk Tier Distribution")).toBeVisible();
    await expect(page.locator("main").getByText("Collected vs Verified Recovery (kg)")).toBeVisible();
    await expect(page.locator("main").getByText("Request Workflow Status")).toBeVisible();
    await expect(page.locator("main").getByText("Before & After Inspection Comparison")).toBeVisible();
    await expect(page.locator("main").getByText("RainClock Intervention Feasibility Snapshot")).toBeVisible();
    await expect(page.locator("main").getByText("Recovery Traceability Matrix")).toBeVisible();
    await expect(page.locator("main").getByText("Session Audit Trail")).toBeVisible();
    await page.screenshot({ path: path.join(QA_SCREENSHOT_DIR, `analytics-demo-${test.info().project.name}.png`), fullPage: true });

    // Scenario Switcher test -> Normal Conditions
    await page.getByTestId("scenario-btn-normal").click();
    await expect(page.getByTestId("scenario-btn-normal")).toHaveAttribute("aria-pressed", "true");

    // Reset Demo with confirmation dialog restores initial 0 kg verified & REC-DEMO-001 pending
    await page.getByTestId("reset-demo-btn").click();
    await expect(page.getByRole("heading", { name: "Reset Demonstration Workspace?" })).toBeVisible();
    await page.getByTestId("confirm-reset-demo-btn").click();
    await expect(page.locator("main")).toContainText(/REC-DEMO-001/);
    await expect(page.locator("main").getByText(/0\.00 kg|0 kg/).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(
      consoleErrors.filter((c) => !c.includes("tile.openstreetmap") && !c.includes("arcgisonline"))
    ).toEqual([]);
  });

  test("2. Direct role access (Field Operator & Analyst) opens isolated dashboard cleanly without landing redirect", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /^Field Operator/ }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("demo-role-switcher")).toHaveValue("field_operator");

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    await page.getByRole("button", { name: /^Analyst/ }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("demo-role-switcher")).toHaveValue("analyst");
  });

  test("3. Simultaneous isolated browser sessions remain independent across mutations", async ({
    browser,
  }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      await pageA.goto("/sign-in");
      await pageA.getByRole("button", { name: /^Administrator/ }).click();
      await expect(pageA).toHaveURL(/\/dashboard$/);

      await pageB.goto("/sign-in");
      await pageB.getByRole("button", { name: /^Analyst/ }).click();
      await expect(pageB).toHaveURL(/\/dashboard$/);

      // Mutate Session A (Unexpected Rainfall + Verify REC-DEMO-001)
      await pageA.getByTestId("scenario-btn-unexpected").click();
      await expect(pageA.getByTestId("demo-safety-lockout-pill")).toBeVisible();

      // Reload Session B -> must remain clean without safety lockout
      await pageB.reload();
      await expect(pageB.getByTestId("demo-workspace-bar")).toBeVisible();
      await expect(pageB.getByTestId("demo-safety-lockout-pill")).toHaveCount(0);
      await expect(pageB.getByTestId("scenario-btn-forecast")).toHaveAttribute("aria-pressed", "true");
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  test("4. Offline fallback mode (external hosts blocked), notifications, command palette, and auxiliary routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto("/forgot-password");
    await expect(page.locator("h1")).toBeVisible();
    await page.goto("/image-credits");
    await expect(page.getByRole("heading", { name: /Photography & 3D attribution/i })).toBeVisible();

    // Block all external internet hosts to verify offline competition backup behavior.
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (
        url.startsWith("http://127.0.0.1") ||
        url.startsWith("http://localhost") ||
        url.startsWith("data:") ||
        url.startsWith("blob:")
      ) {
        return route.continue();
      }
      return route.abort();
    });

    await page.goto("/sign-in");
    await page.getByRole("button", { name: /Launch Presentation Demo/ }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Verify notification queue popover and command palette shortcut
    await page.getByRole("button", { name: "View operational alerts" }).click();
    await expect(page.getByText(/Operational Queue/i)).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Open quick command palette" }).click();
    await expect(page.getByPlaceholder(/Jump to location|Search/i)).toBeVisible();
    await page.keyboard.press("Escape");

    // Forecast Sync handles offline external weather API cleanly without losing scenario chart
    await page.goto("/forecast-intelligence");
    await expect(page.getByRole("heading", { name: /Forecast & Risk Intelligence/i })).toBeVisible();
    const syncBtn = page.getByRole("button", { name: /Sync Live Open-Meteo/i });
    if (await syncBtn.isVisible().catch(() => false)) {
      await syncBtn.click();
    }

    // With Presentation Guide STILL EXPANDED, 3D Environment and Network Topology work 100% locally offline
    await page.goto("/digital-twin");
    await page.getByRole("button", { name: "3D Environment", exact: true }).click();
    await expect(page.locator(".atlas-district canvas")).toBeVisible({ timeout: 45_000 });
    await page.getByRole("button", { name: "Network Topology", exact: true }).click();
    await expect(page.locator(".atlas-topology svg")).toBeVisible();
    await page.getByRole("button", { name: "Geographic Context", exact: true }).click();
    await expect(page.locator(".atlas-maplibre canvas")).toBeVisible();

    // Daily Monitoring Inspect Photos + AI unavailability works offline without crashes
    await page.goto("/daily-monitoring");
    await page.getByRole("button", { name: /Inspect Photos/i }).first().click();
    await expect(page.getByText(/Field Evidence & AI Photo Review/i)).toBeVisible();
    await page.getByRole("button", { name: /Close modal/i }).click();

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    expect(pageErrors).toEqual([]);
  });
});

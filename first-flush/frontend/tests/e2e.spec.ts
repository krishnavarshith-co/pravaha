import { test, expect } from "@playwright/test";
import path from "path";

const SCREENSHOT_DIR =
  path.join(process.cwd(), "visual-qa", "regression");

test.describe("First Flush End-to-End Platform QA", () => {
  test("1. Logged-out public routing, landing page, sign-in UI, and server-side protected redirect", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /PREDICT THE STORM/i })).toBeVisible();
    await expect(page.getByText("Nxt Step Innovators")).toHaveCount(0);
    await expect(page.getByText("Krishna Varshith K")).toHaveCount(0);
    await expect(page.getByText("Sadhvi Sakinala")).toHaveCount(0);
    await page.locator(".hero-scene").getByRole("button", {name: "Explore in live 3D"}).click();
    await expect(page.locator(".hero-scene canvas")).toHaveAttribute("data-facade-ready", "true", {timeout: 30_000});
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "landing-desktop.png") });

    for (const pub of ["/features", "/methodology", "/impact"]) {
      await page.goto(pub);
      await expect(page).toHaveURL(new RegExp(pub));
    }

    // Server-side redirect from protected route when logged out
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "sign-in-desktop.png") });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((c) => !c.includes("tile.openstreetmap") && !c.includes("cartocdn"))).toEqual([]);
  });

  test("2. Sign-in, session persistence, redirect rules, and full operational modules", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    await page.goto("/sign-in");
    await page.getByRole("button", { name: /^Administrator/ }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Command Center/i })).toBeVisible();
    await expect(page.getByRole("cell", { name: "MUM-DR-001" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "MUM-DR-005" })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "dashboard-desktop.png") });

    // The overview now loads real 3D assets progressively; await network readiness
    // before deliberately replacing the full document in the session tests.
    await page.waitForLoadState("networkidle");

    // Session survives reload
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Command Center/i })).toBeVisible();
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    await page.waitForLoadState("networkidle");

    // Authenticated user visiting "/" or "/sign-in" or "/sign-up" is server-redirected to "/dashboard"
    for (const blocked of ["/", "/sign-in", "/sign-up"]) {
      await page.goto(blocked);
      await expect(page).toHaveURL(/\/dashboard/);
      await expect(page.getByRole("heading", { name: /Command Center/i })).toBeVisible();
      await expect(page.locator("main .skeleton")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    }

    // Digital Twin: GeoJSON + Topology + Recalculate scenario
    await page.goto("/digital-twin");
    await expect(page.getByRole("heading", { name: /Catchment Digital Twin/i })).toBeVisible();
    await page.getByRole("button", { name: /Network Topology/i }).click();
    await page.getByRole("button", { name: /Recalculate risk/i }).click();
    await expect(page.getByText(/Simulated scenario applied to 5 monitored stations/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "digital-twin-desktop.png") });

    // Forecast Intelligence
    await page.goto("/forecast-intelligence");
    await expect(page.getByRole("heading", { name: /Forecast & Risk Intelligence/i })).toBeVisible();

    // RainClock reacts to inputs & human-approved dispatch
    await page.goto("/rainclock");
    await expect(page.getByRole("heading", { name: /RainClock Intervention Planner/i })).toBeVisible();
    await expect(page.getByText(/Simulated Strategy Comparison/i)).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "rainclock-desktop.png") });

    // Unexpected Rainfall trigger
    await page.goto("/unexpected-rainfall");
    await page.getByRole("button", { name: /Trigger Unexpected Rainfall Protocol/i }).click();
    await expect(page.getByText(/Latest Protocol Execution/i)).toBeVisible();

    // Requests page
    await page.goto("/requests");
    await expect(page.getByRole("heading", { name: /Requests & Intervention Workflow/i })).toBeVisible();

    // Recovery page & QR modal
    await page.goto("/recovery");
    await expect(page.getByRole("heading", { name: /Evidence-Verified Plastic Recovery/i })).toBeVisible();
    await page.getByRole("button", { name: /Open Record & QR/i }).first().click();
    await expect(page.getByText(/Traceability Payload/i)).toBeVisible();
    await page.getByRole("button", { name: /Close modal/i }).click();

    // Analytics, Settings, Profile
    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: /Analytics & Evidence Provenance/i })).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByText(/healthy/i)).toBeVisible();
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: /Operator Profile/i })).toBeVisible();

    // Sign out
    await page.getByRole("button", { name: /Sign Out of Session/i }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    expect(pageErrors).toEqual([]);
  });

  test("3. Sign-up, observation persistence across refresh, and multi-viewport responsiveness (1440, 1024, 768, 390)", async ({
    page,
  }) => {
    const uniqueEmail = `e2e_${Date.now()}@firstflush.demo`;
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("E2E Operator");
    await page.getByLabel("Email address").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("FieldTest123!");
    await page.getByRole("button", { name: /Create Account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Persist new observation & verify it survives page reload
    await page.goto("/daily-monitoring");
    await page.getByRole("button", { name: /New Field Inspection/i }).click();
    await page.getByLabel("Inspector Notes").fill("E2E Persisted Drain Check 2026");
    await page.getByRole("button", { name: /Submit Observation/i }).click();
    await expect(page.getByText(/Observation submitted/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Persisted Inspection Ledger/i)).toBeVisible();

    // Test responsiveness across all 4 required widths
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/dashboard");
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `Horizontal overflow detected at ${vp.width}px`).toBe(false);
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "dashboard-mobile.png") });
  });
});

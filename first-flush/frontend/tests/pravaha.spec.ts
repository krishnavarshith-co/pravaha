import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

async function login(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test("Requested destination, command keyboard navigation, and persisted accessibility preferences", async ({
  page,
}) => {
  await page.goto("/recovery");
  await expect(page).toHaveURL(/sign-in\?next=/);
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/recovery$/);
  await page
    .getByRole("button", { name: "Open quick command palette" })
    .click();
  const search = page.getByRole("combobox", {
    name: "Search platform commands",
  });
  await search.fill("Settings");
  await search.press("Enter");
  await expect(page).toHaveURL(/settings/);
  await page.getByLabel("Reduce motion", { exact: false }).check();
  await page.getByLabel("Comfortable reading", { exact: false }).check();
  await page.reload();
  await expect(
    page.getByLabel("Comfortable reading", { exact: false }),
  ).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute(
    "data-reduce-motion",
    "true",
  );
  await page.getByLabel("Comfortable reading", { exact: false }).uncheck();
  await page.getByLabel("Reduce motion", { exact: false }).uncheck();
});

test("Evidence previews, persisted uploads, comparison, and upload retry do not create duplicate inspections", async ({
  page,
}) => {
  await login(page);
  await page.goto("/daily-monitoring");
  await page.getByRole("button", { name: /New Field Inspection/ }).click();
  await page
    .getByLabel("Inspector Notes")
    .fill(`PRAVAHA evidence QA ${Date.now()}`);
  const fixture = path.join(process.cwd(), "public/images/marine-rain.jpg");
  await page.locator("#before-photo").setInputFiles(fixture);
  await page.locator("#after-photo").setInputFiles(fixture);
  await expect(
    page.getByAltText("Before-Cleaning Photograph preview"),
  ).toBeVisible();
  let creates = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && /\/api\/backend\/observations$/.test(r.url()))
      creates++;
  });
  await page.route(
    "**/api/backend/observations/*/upload/before",
    (route) =>
      route.fulfill({
        status: 503,
        json: { detail: "Test upload interruption" },
      }),
    { times: 1 },
  );
  await page
    .getByRole("button", { name: "Submit Observation", exact: true })
    .click();
  await expect(
    page.getByText("Test upload interruption", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Submit Observation", exact: true })
    .click();
  await expect(
    page.getByText("Observation submitted & persisted", { exact: true }),
  ).toBeVisible();
  expect(creates).toBe(1);
  await page.reload();
  await page
    .getByRole("button", { name: /Inspect Photos/ })
    .first()
    .click();
  await expect(
    page.getByRole("slider", { name: "Before and after comparison" }),
  ).toBeVisible();
  await page
    .getByRole("slider", { name: "Before and after comparison" })
    .fill("70");
});

test("Workflow board opens real requests and destructive transitions require confirmation", async ({
  page,
}) => {
  await login(page);
  await page.goto("/requests");
  await page
    .getByRole("button", { name: "Workflow board", exact: true })
    .click();
  await expect(page.locator(".request-board")).toBeVisible();
  await page.locator(".request-board-card").first().click();
  await expect(page.getByText("Activity Audit Trail")).toBeVisible();
  await page.getByRole("button", { name: "Close modal", exact: true }).click();
  await page
    .getByRole("button", { name: /Create Request|New Request/ })
    .click();
  await page.getByLabel(/Title/).fill(`PRAVAHA workflow ${Date.now()}`);
  await page.getByRole("button", { name: /Create Draft/ }).click();
  await expect(
    page.getByText("Request created in Draft status", { exact: true }),
  ).toBeVisible();
  await page
    .locator(".request-board-card")
    .filter({ hasText: "PRAVAHA workflow" })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Move to cancelled", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm request decision" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep request", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Move to submitted", exact: true }),
  ).toBeEnabled();
});

test("All operational modules remain usable on mobile without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  for (const route of [
    "dashboard",
    "daily-monitoring",
    "forecast-intelligence",
    "rainclock",
    "unexpected-rainfall",
    "requests",
    "recovery",
    "analytics",
    "settings",
  ]) {
    await page.goto("/" + route);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator("main .skeleton")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      route,
    ).toBeTruthy();
    await page.screenshot({
      path: `visual-qa/after/${route}-390-${test.info().project.name}.png`,
      fullPage: true,
    });
  }
});

test("3D workspace exposes five stations, mode controls, camera presets, and a graceful fallback", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.goto("/digital-twin");
  await page.getByRole("button", { name: "3D Environment", exact: true }).click();
  await expect(
    page.getByTestId("catchment-digital-twin-console"),
  ).toBeVisible();
  for (const mode of ["normal", "forecast", "unexpected"]) {
    await page.getByTestId(`mode-btn-${mode}`).click();
    await expect(page.getByTestId(`mode-btn-${mode}`)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await page.getByTestId("mode-btn-forecast").click();
  await page.getByRole("button", { name: "View Outfall", exact: true }).click();
  await page.getByRole("button", { name: "Reset Camera", exact: true }).click();
  for (const id of ["DR-001", "DR-002", "DR-003", "DR-004", "DR-005"])
    await expect(
      page
        .getByTestId("catchment-digital-twin-console")
        .getByRole("button")
        .filter({ hasText: id })
        .first(),
    ).toBeVisible();
  await page
    .getByRole("button", { name: "Geographic Context", exact: true })
    .first()
    .click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  expect(errors).toEqual([]);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl") || type === "experimental-webgl")
        return null;
      return original.apply(this, [type, ...args] as Parameters<
        typeof original
      >);
    } as typeof original;
  });
  await page.goto("/digital-twin");
  await page.getByRole("button", { name: "3D Environment", exact: true }).click();
  await expect(
    page.getByText(
      "WebGL 3D rendering is unavailable in this browser context.",
    ),
  ).toBeVisible();
});

import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: /^Administrator/ }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/digital-twin");
  await expect(page.locator(".atlas-status")).toContainText("5");
  await expect(page.locator(".atlas-marker-host")).toHaveCount(7);
}
test("Atlas: real data, shared station selection, scenarios, missing inputs, view persistence and presenter", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page);
  await expect(
    page.getByLabel("Conceptual drain network", { exact: true }),
  ).toBeChecked();
  await page.getByLabel("Search conceptual locations").fill("Worli");
  await page
    .getByRole("button", { name: "Worli Market Nala", exact: true })
    .click();
  await expect(page.locator(".atlas-details h2")).toHaveText(
    "Worli Market Nala",
  );
  await expect(page.locator(".atlas-details")).toContainText(
    "Factor completeness",
  );
  await page
    .getByRole("button", { name: "Network Topology", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Select Santacruz West Culvert", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".atlas-details h2")).toHaveText(
    "Santacruz West Culvert",
  );
  await page.getByRole("button", { name: "Collapse site details" }).click();
  await page.getByLabel("Rainfall intensity value").fill("41");
  await expect(page.locator(".atlas-status")).toContainText("26 mm/hr");
  await page
    .getByRole("button", { name: "Apply scenario", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Simulated scenario applied to 5" }),
  ).toBeVisible();
  await expect(page.locator(".atlas-status")).toContainText("41 mm/hr");
  await page
    .getByRole("checkbox", { name: "Rainfall intensity", exact: true })
    .uncheck();
  await page
    .getByRole("button", { name: "Apply scenario", exact: true })
    .click();
  await expect(page.locator(".atlas-status")).toContainText("Rainfall missing");
  await page.getByRole("button", { name: "Site details", exact: true }).click();
  await expect(page.locator(".atlas-details")).toContainText("Missing");
  await page.getByRole("button", { name: "Collapse site details" }).click();
  await page.getByRole("button", { name: "Restore defaults" }).click();
  await page
    .getByRole("button", { name: "Apply scenario", exact: true })
    .click();
  await expect(page.locator(".atlas-status")).toContainText("26 mm/hr");
  await page
    .getByRole("button", { name: "Geographic Context", exact: true })
    .click();
  await expect(
    page.locator(".atlas-marker.is-selected .atlas-marker-label"),
  ).toHaveText(/DR-002/);
  await expect(page.locator(".leaflet-container")).toHaveCount(1);
  await page.getByRole("button", { name: "Satellite", exact: true }).click();
  await expect(page.locator(".satellite-tiles")).toHaveCount(1);
  expect(
    await page
      .locator(".satellite-tiles")
      .evaluate((e) => getComputedStyle(e).filter),
  ).toBe("none");
  await page.getByRole("button", { name: "Cartographic", exact: true }).click();
  await expect(page.locator(".leaflet-control-attribution")).toContainText(
    "OpenStreetMap",
  );
  await page.getByRole("button", { name: "Fit all", exact: true }).click();
  await page.getByRole("button", { name: "Guided story", exact: true }).click();
  for (let i = 0; i < 5; i++)
    await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Intervention Planning", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open RainClock", exact: true }),
  ).toHaveAttribute("href", "/rainclock");
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Mumbai Coastal Context", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Exit guided story" }).click();
  expect(errors).toEqual([]);
});
test("Atlas: mobile panels, keyboard, tile failure retry and station API failure", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await page.waitForTimeout(1100); // Allow the 850ms camera transition to finish before asserting final bounds.
  await expect
    .poll(() =>
      page.locator(".atlas-marker-host").evaluateAll((markers) => {
        const map = document
          .querySelector(".atlas-viewport")!
          .getBoundingClientRect();
        return markers.every((marker) => {
          const r = marker.getBoundingClientRect();
          return (
            r.x >= map.x &&
            r.y >= map.y &&
            r.right <= map.right &&
            r.bottom <= map.bottom
          );
        });
      }),
    )
    .toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".atlas-console")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole("button", { name: "Layers & scenario", exact: true })
    .click();
  await expect(page.getByLabel("Search conceptual locations")).toBeVisible();
  await page.getByLabel("Search conceptual locations").fill("Bandra");
  await page
    .getByRole("button", { name: "Bandra Bazaar Channel", exact: true })
    .click();
  await expect(page.locator(".atlas-console")).toHaveCount(0);
  await expect(page.locator(".atlas-details h2")).toHaveText(
    "Bandra Bazaar Channel",
  );
  await page.getByRole("button", { name: "Collapse site details" }).click();
  await page.route("**/World_Imagery/MapServer/tile/**", (r) => r.abort());
  await page
    .getByRole("button", { name: "Layers & scenario", exact: true })
    .click();
  await page.getByRole("button", { name: "Satellite", exact: true }).click();
  await page
    .getByRole("button", { name: "Collapse intelligence console" })
    .click();
  await expect(page.getByRole("button", { name: "Retry tiles" })).toBeVisible();
  await page.getByRole("button", { name: "Retry tiles" }).click();
  await page.route("**/api/backend/locations?**", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Station service unavailable" }),
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Station data unavailable" }),
  ).toBeVisible();
  await page.unroute("**/api/backend/locations?**");
  await page.getByRole("button", { name: "Retry station data" }).click();
  await expect(page.locator(".atlas-marker-host")).toHaveCount(7);
});
test("Atlas: lazy live 3D, selected node parity and return to geographic context", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await enter(page);
  await page
    .getByRole("button", { name: "3D Environment", exact: true })
    .click();
  await expect(page.locator(".atlas-district canvas")).toBeVisible();
  const node = page
    .locator(".atlas-district .district-label")
    .filter({ hasText: "DR-003" });
  await expect(node).toBeVisible({ timeout: 60000 });
  await node.click();
  await expect(page.locator(".atlas-details h2")).toHaveText(
    "Dharavi Link Collector",
  );
  await page
    .getByRole("button", { name: "Network Topology", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Select Dharavi Link Collector",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Geographic Context", exact: true })
    .click();
  await expect(
    page.locator(".atlas-marker.is-selected .atlas-marker-label"),
  ).toHaveText(/DR-003/);
  await expect(page.locator(".leaflet-container")).toHaveCount(1);
});

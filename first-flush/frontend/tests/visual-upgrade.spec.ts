import { test, expect } from "@playwright/test";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", {name:/^Administrator/}).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("Immersive Twin: layers, search, selection, camera, topology, exit and mobile panels", async ({page}) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await signIn(page);
  await page.goto("/digital-twin");
  await expect(page.locator(".twin-workspace")).toHaveClass(/is-immersive/);
  await expect(page.getByLabel("Conceptual drain network", {exact:true})).toBeChecked();
  await page.getByLabel("Search conceptual locations").fill("Worli");
  await page.getByRole("button", {name:"Worli Market Nala",exact:true}).click();
  await expect(page.locator(".twin-details h2")).toHaveText("Worli Market Nala");
  await expect(page.getByLabel("Conceptual drain network", {exact:true})).toBeChecked();
  await page.getByRole("button",{name:"Collapse site details"}).click();
  await page.getByRole("button",{name:"Fit all",exact:true}).click();
  await page.getByTitle("Select Santacruz West Culvert",{exact:true}).click();
  await expect(page.locator(".twin-details h2")).toHaveText("Santacruz West Culvert");
  await page.getByRole("button",{name:"Cartographic",exact:true}).click();
  await expect(page.getByRole("button",{name:"Cartographic",exact:true})).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cartographic-tiles img.leaflet-tile-loaded").first()).toBeAttached({ timeout: 20_000 });
  await page.getByRole("button",{name:"Reset camera",exact:true}).click();
  await page.getByRole("button",{name:"Zoom in",exact:true}).click();
  await page.getByRole("button",{name:"Zoom out",exact:true}).click();
  await page.getByRole("button",{name:"Network Topology",exact:true}).click();
  await page.getByRole("button",{name:"Select Worli Market Nala",exact:true}).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".twin-details h2")).toHaveText("Worli Market Nala");
  await page.getByRole("button",{name:"Exit immersive view"}).click();
  await expect(page.locator(".twin-workspace")).toHaveClass(/is-standard/);
  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await expect(page.locator(".twin-details")).toBeHidden();
  await page.getByRole("button",{name:"Layers & scenario"}).click();
  await expect(page.getByLabel("Search conceptual locations")).toBeVisible();
  await page.getByRole("button",{name:"Site details",exact:true}).click();
  await expect(page.locator(".twin-controls")).toBeHidden();
  await expect(page.locator(".twin-details h2")).toBeVisible();
  expect(errors).toEqual([]);
});

test("RainClock updates timeline from API, revokes approval on changes, and enforces safety lock", async ({page}) => {
  await signIn(page);
  await page.goto("/rainclock");
  await expect(page.locator(".rain-window-value")).toContainText("03:30");
  const approve = page.getByLabel(/Human Supervisor Approval/);
  const dispatch = page.getByRole("button",{name:"Approve & Create Field Requests"});
  await expect(dispatch).toBeDisabled();
  await approve.check();
  await expect(dispatch).toBeEnabled();
  await page.getByLabel("Forecast Rain Arrival").fill("5");
  await expect(page.locator(".rain-window-value")).toContainText("05:00");
  await expect(approve).not.toBeChecked();
  await expect(dispatch).toBeDisabled();
  await page.getByLabel("Simulate Active Rainfall Safety Lock").check();
  await expect(page.getByText("No safe pre-rain assignments for this scenario.")).toBeVisible();
  await expect(dispatch).toHaveCount(0);
});

test("Cinematic hero retains viewport height and usable navigation with reduced motion", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const viewport of [{width:1920,height:1080},{width:1440,height:900},{width:1024,height:768},{width:768,height:1024},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("heading",{name:/Predict the Storm/i})).toBeVisible();
    expect(await page.locator(".cinematic-hero:visible").evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(viewport.height);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.getByRole("button",{name:"Open navigation menu"}).click();
  await page.getByRole("link",{name:"Operating Modes",exact:true}).last().click();
  await expect(page.locator("#operating-modes")).toBeInViewport();
});

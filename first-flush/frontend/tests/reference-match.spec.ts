import { test, expect } from '@playwright/test';

test('Reference compositions preserve interactive story, modes, risk controls, and capacity', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Predict the storm.');
  await expect(page.locator('.sculpture-artwork img')).toBeVisible();
  await expect(page.locator('.hero-scene canvas')).toHaveCount(0);
  await page.locator('#narrative [role=tab]').last().click();
  await expect(page.locator('#narrative .liquid-glass')).toContainText('Stage 06: Verified Recovery');
  await page.locator('#narrative [role=tab]').first().click();
  await expect(page.locator('.narrative-sculpture-art')).toBeVisible();
  await page.locator('.solution-tabs [role=tab]').nth(2).click();
  await expect(page.locator('.solution-panel')).toContainText('Safety hold');
  await page.locator('.solution-tabs [role=tab]').first().click();
  await expect(page.locator('.solution-panel input[type=file]').first()).toBeAttached();
  const twin = page.locator('#digital-twin-preview');
  await twin.scrollIntoViewIfNeeded();
  await twin.getByRole('button', {name:'Select DR-002', exact:true}).click();
  await expect(twin.getByRole('complementary', {name:/Inspection details/})).toBeVisible();
  await twin.getByRole('button', {name:'Reset Camera',exact:true}).click();
  await twin.getByTestId('mode-btn-unexpected').click();
  await expect(twin.getByTestId('simulated-scenario-notice')).toContainText(/Safety|Unexpected|Active|rain/i);
  await expect(twin.locator('.reference-district')).toHaveAttribute('data-weather','rain');
  await twin.getByLabel('Scenario Rainfall', {exact:true}).fill('12');
  await expect(twin.getByTestId('twin-rainfall-readout')).toHaveText('12 mm/hr');
  const flow=twin.getByRole('switch',{name:'Flow',exact:true});
  await flow.uncheck();await expect(twin.locator('.reference-flow-motion')).toHaveCount(0);
  const slider=page.getByRole('slider',{name:'Public scenario arrival window'});
  await slider.fill('30');await expect(page.locator('.preview-clock')).toContainText('00:30');
  await expect(page.locator('.preview-window-facts')).toContainText('0 feasible sites');
  await slider.fill('360');await expect(page.locator('.preview-window-facts')).toContainText('5 feasible sites');
  await page.locator('#workflow-architecture [role=tab]').nth(4).click();
  await expect(page.locator('#workflow-architecture .platinum-card')).toContainText('Auditable recovery passport');
  expect(errors).toEqual([]);
});

test('Reference sign-in and Responsible AI route stay usable across viewport sizes',async({page})=>{
  await page.goto('/sign-in');
  await expect(page.getByRole('region', { name: 'Explore the experience.' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Launch Presentation Demo/ })).toBeEnabled();
  await page.getByLabel('Password',{exact:true}).fill('SampleCheck1');
  await page.getByRole('button',{name:'Show password',exact:true}).click();
  await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','text');
  for(const width of [1672,1280,768,390]) {
    await page.setViewportSize({width,height:880});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page.getByRole('button',{name:'Sign In',exact:true})).toBeVisible();
  }
  await page.goto('/responsible-ai-principles');
  await expect(page.getByRole('heading',{name:/scientific honesty/})).toBeVisible();
  await expect(page.locator('.principles-grid > article, .principles-grid > div')).toHaveCount(6);
  await page.goto('/');
  await page.getByRole('button',{name:'Open navigation menu'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button',{name:'Close navigation menu'}).click();
  for(const width of [390,768,1280,1672]) {
    await page.setViewportSize({width,height:880});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

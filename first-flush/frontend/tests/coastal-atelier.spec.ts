import {test,expect} from '@playwright/test';

test('Coastal glass sculpture supports manual orbit, pause, reset and fullscreen', async({page})=>{
  test.setTimeout(90000);
  await page.goto('/');
  await page.locator('.hero-scene').getByRole('button',{name:'Explore in live 3D'}).click();
  const canvas=page.locator('.hero-scene canvas');
  await expect(canvas).toHaveAttribute('data-sculpture-ready','true',{timeout:45000});
  await expect(page.locator('.splash-gate')).toBeHidden();
  const before=await canvas.getAttribute('data-camera');
  const b=await canvas.boundingBox();if(!b)throw new Error('Missing canvas');
  await page.mouse.move(b.x+b.width*.65,b.y+b.height*.45);await page.mouse.down();
  await page.mouse.move(b.x+b.width*.8,b.y+b.height*.5,{steps:12});await page.mouse.up();
  await expect.poll(()=>canvas.getAttribute('data-camera')).not.toBe(before);
  await page.getByRole('button',{name:'Pause coastal scene',exact:true}).click();
  await page.waitForTimeout(250);const paused=await canvas.getAttribute('data-camera');
  await page.waitForTimeout(350);expect(await canvas.getAttribute('data-camera')).toBe(paused);
  await page.getByRole('button',{name:'Reset coastal camera',exact:true}).click();
  await expect.poll(()=>canvas.getAttribute('data-camera')).not.toBe(paused);
  await page.getByRole('button',{name:'Fullscreen sculpture',exact:true}).click();
  await expect(page.getByRole('button',{name:'Exit sculpture fullscreen',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Exit sculpture fullscreen',exact:true}).click();
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme)).toBe('light');
});

test('Command Center station inspector uses persisted API risk and all overview layers work', async({page})=>{
  test.setTimeout(90000);
  await page.goto('/sign-in');await page.getByRole('button',{name:/^Administrator/}).click();await expect(page).toHaveURL(/dashboard/);
  const data=await (await page.request.get('/api/backend/risk/assessments/latest')).json();
  await page.locator('.operations-station-picker').getByRole('button',{name:'DR-002',exact:true}).click();
  await expect(page.locator('.operations-inspector h2')).toHaveText('DR-002');
  const risk=data.find((r:{location_id:string})=>r.location_id==='loc-002');
  await expect(page.locator('.operations-inspector')).toContainText(risk.total_risk_score.toFixed(1));
  for(const label of ['Infrastructure View','Risk Intelligence','Environmental View']){
    const button=page.getByRole('button',{name:label,exact:true});await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
  }
  await page.getByRole('button',{name:'View details & intervention',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  for(const width of [1920,1440,1280,768,390]){
    await page.setViewportSize({width,height:width===390?844:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

import {test,expect} from '@playwright/test';

test('Rendering quality persists and performance mode caps canvas density',async({page})=>{
  await page.goto('/sign-in');
  await page.getByRole('button',{name:/^Administrator/}).click();
  await page.waitForURL('**/dashboard');await page.waitForLoadState('networkidle');
  await page.goto('/settings');
  await page.getByLabel('3D rendering quality',{exact:true}).selectOption('performance');
  await page.reload();await expect(page.getByLabel('3D rendering quality',{exact:true})).toHaveValue('performance');
  await page.goto('/dashboard');
  const canvas=page.locator('.operations-stage canvas');await expect(canvas).toHaveAttribute('data-render-status','ready');
  expect(await canvas.evaluate(c=>(c as HTMLCanvasElement).width/c.clientWidth)).toBeLessThanOrEqual(1.01);
  await page.waitForLoadState('networkidle');await page.goto('/');await expect(page).toHaveURL(/dashboard/);
});

test('Interactive wave recovers from WebGL context loss',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Context-loss extension checked in Chrome; WebKit covered by the interaction suite.');
  await page.goto('/');await page.locator('.hero-scene').getByRole('button',{name:'Explore in live 3D'}).click();const canvas=page.locator('.hero-scene canvas');await expect(canvas).toHaveAttribute('data-environment-status','ready');
  const supported=await canvas.evaluate(c=>{const gl=(c as HTMLCanvasElement).getContext('webgl2');const ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();setTimeout(()=>ext.restoreContext(),800);return true;});
  expect(supported).toBe(true);
  await expect(canvas).toHaveAttribute('data-render-status','reconnecting');
  await expect(canvas).toHaveAttribute('data-render-status','ready',{timeout:15000});
  await page.getByRole('button',{name:'Reset coastal camera',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-sculpture-ready','true');
});

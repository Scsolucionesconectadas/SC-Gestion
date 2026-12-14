import {test,expect} from '@playwright/test';

test('prototipo público sin sesión ni conexión a los servicios del ERP',async({page})=>{
  const errors=[],requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  await page.goto('/prototipo.html');
  await expect(page).toHaveTitle(/Tres formas de empezar/);
  await expect(page.locator('[data-open=crm]')).toBeVisible();
  await page.locator('[data-mode=store]').click();
  const ids=await page.locator('[data-open]').evaluateAll(nodes=>nodes.map(n=>n.dataset.open));
  expect(new Set(ids).size).toBe(26);
  for(const id of ids){
    await page.locator('[data-open="'+id+'"]').click();
    expect(await page.locator('.sc-flow li').count(),id).toBeGreaterThanOrEqual(3);
    await page.locator('[data-back]').click();
  }
  await page.locator('nav [data-mode=apps]').click();
  await page.locator('#company').selectOption('practice');
  await expect(page.locator('[data-open=pos]')).toHaveCount(0);
  await page.locator('[data-open=agenda]').click();
  await expect(page.locator('#out')).toContainText('Calendario por recurso');
  await expect(page.locator('.sc-flow li')).toHaveCount(4);
  await expect(page.locator('.sc-flow')).toContainText('Identificá al paciente');
  await page.keyboard.press('Escape');
  await page.locator('nav [data-mode=today]').click();
  await page.locator('[data-done=agenda]').click();
  await expect(page.locator('[data-done=agenda]')).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-mode=store]').click();
  await expect(page.locator('[data-toggle=pos]')).toBeDisabled();
  await page.locator('[data-toggle=stock]').click();
  await page.locator('[data-toggle=sales]').click();
  await page.locator('[data-toggle=pos]').click();
  await page.locator('nav [data-mode=apps]').click();
  await page.locator('[data-pin=pos]').click();
  await page.locator('nav [data-mode=pins]').click();
  await expect(page.locator('[data-open=pos]')).toBeVisible();
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:800});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.reload();
  await page.selectOption('#company','practice');
  await expect(page.locator('[data-open=pos]')).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(requests.every(path=>['/prototipo.html','/assets/css/prototipo.css','/assets/js/prototipo.js','/assets/js/workflow-guide.js','/assets/js/industries.js','/assets/css/workflow.css'].includes(path))).toBe(true);
});

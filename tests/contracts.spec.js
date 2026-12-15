import {test,expect} from '@playwright/test';
import {nextBillingDate} from '../assets/js/contracts.js';

test('calendario anclado al inicio del abono',()=>{
  expect(nextBillingDate('2028-01-31',1)).toBe('2028-02-29');
  expect(nextBillingDate('2028-01-31',2)).toBe('2028-03-31');
  expect(nextBillingDate('2028-02-29',12)).toBe('2029-02-28');
  expect(nextBillingDate('2026-11-30',3)).toBe('2027-02-28');
});

test('abono por cliente y proyecto, revisión, emisión, pausa y reactivación',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(url => url.pathname === '/assets/js/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.SC_CONFIG = {};'}));
  await page.goto('/');
  await page.getByRole('button',{name:/Entrar a la demo/i}).click();
  await page.locator('[data-view=billing]').click();
  const panel=page.locator('#contracts'),editor=page.locator('#contractEditor');
  const field=n=>editor.locator('[name='+n+']');
  await panel.locator('[data-new]').click();
  await field('client_id').selectOption('demo-client');
  await field('project_id').selectOption('demo-project');
  await field('service').fill('Soporte de sistemas');
  await field('fee').fill('45000.50');
  await field('starts_on').fill('2028-01-31');
  await field('hours_included').fill('10');
  for(const width of [1440,820,375,320]){
    await page.setViewportSize({width,height:740});
    expect(await editor.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await editor.locator('[type=submit]').click();
  await expect(panel).toContainText('Soporte de sistemas');
  await panel.locator('[data-open]').click();
  await expect(editor).toContainText('28/02/2028');
  page.once('dialog',d=>d.accept());
  await editor.locator('[data-prepare]').click();
  await expect(panel).toContainText('Por emitir');
  await expect(page.locator('#invoiceRows tr').filter({hasText:'AB-'})).toHaveCount(1);
  const draft=page.locator('#invoiceRows tr').filter({hasText:'AB-'});
  await expect(draft.locator('[data-payment],[data-invoice-email]')).toHaveCount(0);
  await panel.locator('[data-open]').click();
  await expect(editor.locator('[data-prepare]')).toHaveCount(0);
  page.once('dialog',d=>d.accept());
  await editor.locator('[data-issue]').click();
  await expect(panel).toContainText('29/02/2028');
  await expect(draft.locator('[data-payment]')).toHaveCount(1);
  await panel.locator('[data-open]').click();
  await editor.locator('[data-toggle]').click();
  await expect(panel).toContainText('Pausado');
  await panel.locator('[data-open]').click();
  await expect(editor.locator('[data-prepare]')).toHaveCount(0);
  await editor.locator('[data-toggle]').click();
  await expect(panel).toContainText('En vigencia');
  await panel.locator('select').selectOption('paused');
  await expect(panel).toContainText('No hay abonos');
  await panel.locator('select').selectOption('');
  await page.reload();
  await page.getByRole('button',{name:/Entrar a la demo/i}).click();
  await expect(panel).toContainText('Soporte de sistemas');
  expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

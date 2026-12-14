import {test,expect} from '@playwright/test';
import {cashProjection} from '../assets/js/treasury.js';

test('proyecta saldos sin mezclar vencidos, pagos sin fecha y días fuera del período',()=>{
  const date=n=>new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);
  const bands=cashProjection(date(0),[-1,0,29,30,59,60,89,90,null].map(n=>({due_date:n===null?null:date(n),balance:1.05})),
    [{due_on:date(29),amount:0.33},{due_on:date(60),amount:99}]);
  expect(bands.map(b=>[b.incoming,b.outgoing])).toEqual([[105,0],[210,33],[210,0],[210,9900],[105,0]]);
});

test('Tesorería filtra moneda y proyecto, registra pagos una vez y aísla las pruebas',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=wine&view=billing');
  const panel=page.locator('#treasury'),editor=page.locator('#expenseEditor');
  await panel.locator('[data-expense]').click();
  await editor.locator('[name=supplier]').fill('Taller Central');
  await editor.locator('[name=description]').fill('Ajustes de equipos');
  await editor.locator('[name=amount]').fill('9200.50');
  await editor.locator('[name=due_on]').fill('2024-01-10');
  await editor.locator('[type=submit]').click();
  await expect(panel.locator('.cash-list')).toContainText('Vencidos 1');
  await panel.locator('[data-state=late]').click();
  await panel.locator('.cash-tabs select').selectOption('supplier');
  await expect(panel.locator('.cash-list h4')).toHaveText('Taller Central · 1');
  await expect(panel.locator('[data-projection] article').first()).toContainText('9.200,50');
  await panel.locator('[data-paid]').click();
  await editor.locator('[type=submit]').click();
  await expect(panel.locator('.sc-metrics')).toContainText('9.200,50');
  await expect(panel.locator('[data-projection]')).not.toContainText('9.200,50');
  await expect(panel.locator('.cash-list')).toContainText('Vencidos 0');
  await expect(panel.locator('[data-paid]')).toHaveCount(0);
  await panel.locator('[name=currency]').selectOption('USD');
  await expect(panel).not.toContainText('9.200,50');
  await page.reload();
  await expect(panel.locator('.cash-list')).toContainText('Pagado el');
  await page.setViewportSize({width:340,height:730});
  await panel.locator('.cash-plan summary').click();
  await panel.locator('[data-expense]').click();
  expect(await editor.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await editor.getByText('Cancelar').click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.goto('/?sandbox=practice&view=billing');
  await expect(panel.locator('.cash-list')).toContainText('Sin gastos');
  expect(errors).toEqual([]);
});

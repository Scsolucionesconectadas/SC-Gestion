import {test,expect} from '@playwright/test';

test('caja, catálogo, cobro combinado, ticket, devolución total y arqueo',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?sandbox=wine&view=operations');
  const view=page.locator('#operationsView'),pos=view.locator('.pos'),dlg=pos.locator('dialog[open]');
  const click=action=>pos.locator('[data-pos="'+action+'"]:visible').first().click();
  const submit=()=>dlg.locator('[type=submit]').click();
  const field=name=>dlg.locator('[name='+name+']');
  const nav=key=>view.locator('.ops-nav [data-module='+key+']').click();
  const fit=async()=>expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
    ...[...document.querySelectorAll('.pos dialog[open],.pos-products,.pos-basket')].map(n=>n.scrollWidth-n.clientWidth)))).toBeLessThanOrEqual(1);
  await nav('stock');
  const item=view.locator('[data-form=item]'),move=view.locator('[data-form=movement]');
  for(const [sku,label] of [['A001','Malbec Reserva'],['B002','Torrontés']]){
    if(!await item.isVisible())await view.locator('summary').click();
    await item.locator('[name=sku]').fill(sku);
    await item.locator('[name=name]').fill(label);
    await item.locator('button').click();
    await move.locator('[name=item_id]').selectOption({index:sku==='A001'?0:1});
    await move.locator('[name=units]').fill('3');
    await move.locator('button').click();
    await expect(view.locator('[data-product]').filter({hasText:label})).toContainText('3 u.');
  }
  await nav('pos');
  await expect(pos.locator('[data-add]').first()).toBeDisabled();
  for(const [index,price] of [[0,'1.05'],[1,'2']]){
    await pos.locator('[data-catalog]').nth(index).click();
    await field('price').fill(price);
    if(!index)await field('image').setInputFiles({name:'foto.png',mimeType:'image/png',
      buffer:await page.locator('#operationsView h2').screenshot()});
    await submit();
    await expect(dlg).toHaveCount(0);
  }
  await expect(pos.locator('.pos-photo img')).toHaveCount(1);
  await click('open');
  await field('opening').fill('5');
  await submit();
  await expect(pos.locator('.pos-bar')).toContainText('TURNO ABIERTO');
  const search=pos.locator('[data-search]');
  await search.fill('A001');await search.press('Enter');
  await pos.locator('.pos-stepper [data-add]').click();
  await pos.locator('.pos-products [data-add]').nth(1).click();
  await click('discount');
  await field('discount').fill('10');
  await submit();
  await expect(pos.locator('.pos-total')).toContainText('3,70');
  await expect(pos.locator('[data-pos=close]')).toBeDisabled();
  await fit();
  await page.setViewportSize({width:360,height:780});
  await fit();
  await click('pay');await fit();
  await field('cash').fill('2');
  await submit();
  await expect(dlg.locator('[role=alert]')).toContainText('deben sumar');
  await field('card').fill('1');await field('transfer').fill('0.70');
  await submit();
  await expect(dlg.locator('h3')).toContainText('PV-');
  await fit();
  const download=page.waitForEvent('download');
  await click('pdf');
  expect((await download).suggestedFilename()).toMatch(/^PV-.*\.pdf$/);
  await click('cancel');
  await expect(pos.locator('.pos-bar')).toContainText('7,00');
  await nav('stock');
  await expect(view.locator('[data-product]').first()).toContainText('1 u.');
  await nav('pos');
  await click('history');
  await pos.locator('summary').first().click();
  await pos.locator('[data-pos^="ticket-"]').click();
  await click('refund');
  await field('note').fill('Devolución íntegra');
  await submit();
  await expect(dlg.locator('h3')).toContainText('DEV-');
  await click('cancel');
  await expect(pos.locator('.pos-bar')).toContainText('5,00');
  await pos.locator('summary').first().click();
  await pos.getByRole('button',{name:/^PV-/}).click();
  await expect(dlg.locator('[data-pos=refund]')).toHaveCount(0);
  await click('cancel');await click('close');
  await field('counted').fill('4.90');
  await expect(dlg.locator('[data-difference]')).toContainText('Faltante');
  await submit();await expect(dlg.locator('[role=alert]')).toContainText('Explicá');
  await field('note').fill('Diferencia de prueba');await submit();
  await expect(pos.locator('[data-pos=close]')).toHaveCount(0);
  await pos.locator('summary').click();
  await expect(pos.locator('.pos-summary')).toContainText('-0,10');
  await fit();await nav('stock');
  await expect(view.locator('[data-product]').first()).toContainText('3 u.');
  expect(errors).toEqual([]);
});

test('caja en móvil sin productos y sin permiso de operador',async({page})=>{
  await page.setViewportSize({width:320,height:700});
  await page.goto('/?sandbox=wine&view=operations');
  const btn=page.locator('#operationsView .ops-nav [data-module=pos]');
  await btn.click();
  await expect(page.locator('.pos-products')).toContainText('Inventario');
  await expect(page.locator('[data-pos=pay]')).toBeDisabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
  await page.evaluate(()=>{
    const app=window.SC_APP;
    app.currentMembership.role='commercial';
    app.currentMembership.permission_overrides={'stock.view':true,'sales.view':true,'sales.write':true,'pos.use':false};
    app.setView('operations');
  });
  await expect(btn).toHaveCount(0);
  await expect(page.locator('#operationsView .pos')).toHaveCount(0);
});

test('enlace de prueba, catálogo opcional y recuperación del turno',async({page})=>{
  await page.goto('/?sandbox=wine&view=operations&module=pos');
  const pos=page.locator('#operationsView .pos');
  await pos.locator('[data-pos=sample]').click();
  await expect(pos.locator('[data-catalog]')).toHaveCount(6);
  await pos.locator('[data-pos=open]').click();
  await pos.locator('dialog [type=submit]').click();
  await expect(pos.locator('.pos-bar')).toContainText('TURNO ABIERTO');
  await page.reload();
  await expect(pos.locator('.pos-bar')).toContainText('TURNO ABIERTO');
  await expect(pos.locator('[data-pos=sample]')).toHaveCount(0);
  await page.setViewportSize({width:390,height:820});
  await pos.locator('[data-add]').first().click();
  await pos.locator('[data-pos=jump]').click();
  await expect(pos.locator('[data-pos=pay]')).toBeInViewport();
  await pos.locator('[data-pos=pay]').click();
  await pos.locator('[data-pos=all-card]').click();
  await pos.locator('dialog [type=submit]').click();
  await expect(pos.locator('dialog[open]')).toContainText('PV-');
  await expect(pos.locator('.pos-bar')).toContainText('Efectivo esperadoARS 0,00');
});

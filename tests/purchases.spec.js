import {test,expect} from '@playwright/test';

test('compras sin stock para una consultoría y cancelación definitiva',async({page})=>{
  await page.goto('/?sandbox=practice&view=purchases');
  await expect(page.locator('#dashboardView')).toBeVisible();
  await expect(page.locator('[data-view=purchases]')).toBeHidden();
  await page.locator('[data-view=settings]').click();
  await page.locator('[data-settings-tab=industry]').click();
  await page.locator('#industryForm [value=purchases]').check();
  await page.locator('#industryForm [type=submit]').click();
  await page.locator('[data-view=purchases]').click();
  const panel=page.locator('#purchasesView'),dialog=panel.locator('dialog');
  await panel.locator('[data-po-action=request]').click();
  await dialog.locator('[name=subject]').fill('Mantenimiento mensual');
  await dialog.locator('[name=currency]').selectOption('USD');
  await dialog.locator('[type=submit]').click();
  await panel.locator('[data-order]').click();
  await expect(dialog).toContainText('Sin stock');
  page.once('dialog',d=>d.accept());
  await dialog.locator('[data-po-action=cancel-order]').click();
  await expect(panel.locator('.po-row')).toContainText('Cancelada');
  await panel.locator('[data-order]').click();
  await expect(dialog.locator('form')).toHaveCount(0);
  await expect(dialog.locator('[data-po-action=cancel-order]')).toHaveCount(0);
});

test('compra de mercadería, comparación, PDF, recepción parcial, deuda y pago',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto('/?sandbox=wine&view=operations');
  const inventory=page.locator('#operationsView');
  await inventory.locator('.ops-nav [data-module=stock]').click();
  await inventory.locator('[name=name]').fill('Malbec Reserva');
  await inventory.locator('[name=sku]').fill('M-01');
  await inventory.locator('[name=lot]').fill('2026');
  await inventory.locator('[data-form=item] button').click();
  await expect(inventory.locator('[data-product]')).toContainText('Malbec');
  await page.locator('[data-view=purchases]').click();
  const panel=page.locator('#purchasesView'),dialog=panel.locator('dialog');
  const action=key=>panel.locator('[data-po-action='+key+']').first().click();
  const save=op=>dialog.locator('[data-op='+op+'] [type=submit]').click();
  const overflow=async()=>expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
    ...[...document.querySelectorAll('#purchasesView dialog[open]')].map(d=>d.scrollWidth-d.clientWidth)))).toBeLessThanOrEqual(1);
  await action('limits');
  await dialog.locator('[name=ars]').fill('100');
  await save('limit');
  for(const name of ['Bodega Azul','Viñedo Norte']){
    await action('supplier');
    await dialog.locator('[name=name]').fill(name);
    await save('vendor');
    await expect(panel.locator('.po-list')).toContainText(name);
  }
  await action('request');
  await dialog.locator('[name=item_id]').selectOption({index:1});
  await dialog.locator('[name=quantity]').fill('10');
  await save('request');
  await panel.locator('[data-order]').click();
  for(const [i,price] of ['110','100.50'].entries()){
    await dialog.locator('[name=unit_price]').fill(price);
    await save('quote');
    await expect(dialog.locator('.po-bid')).toHaveCount(i+1);
  }
  await expect(dialog.locator('.po-bid').first()).toContainText('Viñedo Norte');
  await expect(dialog.locator('.po-bid').first()).toContainText('Menor precio');
  await dialog.locator('[data-approve]').first().click();
  await expect(dialog.locator('h2')).toContainText('OC-1');
  const [pdf]=await Promise.all([page.waitForEvent('download',{timeout:9000}),action('pdf')]);
  expect(pdf.suggestedFilename()).toBe('OC-1.pdf');
  expect(await pdf.failure()).toBeNull();
  await expect(dialog.locator('[data-op=bill]')).toHaveCount(0);
  const receive=dialog.locator('[data-op=receive]'), bill=dialog.locator('[data-op=bill]');
  await receive.locator('[name=quantity]').fill('4');
  await receive.locator('[name=reference]').fill('R01');
  await save('receive');
  await expect(dialog).toContainText('4 de 10 recibidas');
  await expect(bill.locator('[name=quantity]')).toHaveAttribute('max','4');
  await expect(dialog.locator('[data-po-action=cancel-order]')).toHaveCount(0);
  for(const width of [1440,820,390,320]){
    await page.setViewportSize({width,height:800});
    await overflow();
  }
  await page.setViewportSize({width:1280,height:850});
  await receive.locator('[name=reference]').fill('R01');
  await save('receive');
  await expect(dialog.locator('[role=alert]')).toContainText('ya existe');
  await receive.locator('[name=reference]').fill('R02');
  await save('receive');
  await expect(receive).toHaveCount(0);
  await expect(bill.locator('[name=quantity]')).toHaveValue('10');
  await bill.locator('[name=reference]').fill('FAC-001');
  await save('bill');
  await expect(dialog).toContainText('Pendiente de pago');
  await expect(bill).toHaveCount(0);
  await action('cash');
  const treasury=page.locator('#treasury');
  await expect(treasury.locator('.cash-list')).toContainText('FAC-001');
  await treasury.locator('[data-paid]').click();
  await page.locator('#expenseEditor [type=submit]').click();
  await expect(treasury.locator('.cash-list')).toContainText('Pagado el');
  await page.locator('[data-view=purchases]').click();
  await panel.locator('[data-order]').click();
  await expect(dialog).toContainText('Pagado');
  await page.keyboard.press('Escape');
  await panel.locator('[data-tab=report]').click();
  await expect(panel.locator('.po-list')).toContainText('1 de 1 órdenes completas');
  await page.locator('[data-view=operations]').click();
  await expect(inventory.locator('[data-product]')).toContainText('10 u.');
  expect(errors).toEqual([]);
});

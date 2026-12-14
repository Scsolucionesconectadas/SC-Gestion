import {test,expect} from '@playwright/test';

const fits=async page=>expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
  ...Array.from(document.querySelectorAll('dialog[open]'),d=>d.scrollWidth-d.clientWidth)))).toBeLessThanOrEqual(1);

test('tienda por rubro, dependencias y parámetros aislados por empresa',async({page})=>{
  const form=page.locator('#industryForm');
  await page.goto('/?sandbox=practice&view=settings&tab=industry');
  await expect(form.locator('.industry-option :checked')).toHaveCount(1);
  await expect(form.locator('[value=agenda]')).toBeChecked();
  await expect(form.locator('[value=pos]')).toBeDisabled();
  await expect(page.locator('[data-view=projects]')).toBeHidden();
  await expect(page.locator('[data-view=budgets]')).toBeHidden();
  await form.locator('[data-config=agenda]').click();
  await form.locator('[name=agenda_minutes]').fill('45');
  await form.locator('[name=agenda_people]').fill('Ana, Belén');
  await form.locator('[name=agenda_rooms]').fill('Consultorio 1, Consultorio 2');
  await form.locator('[name=agenda_open]').fill('8');
  await form.locator('[name=agenda_close]').fill('17');
  await form.locator('[name=agenda_days]').selectOption('5');
  await form.locator('[type=submit]').click();
  await page.reload();
  await page.locator('[data-view=operations]').click();
  await expect(page.locator('#operationsView [name=minutes]')).toHaveValue('45');
  const agenda=page.locator('#operationsView');
  await agenda.locator('[name=professional]').selectOption('Belén');
  await agenda.locator('[name=resource]').selectOption('Consultorio 2');
  await agenda.locator('[name=starts_at]').fill('2028-01-10T07:00');
  await expect(agenda.locator('[data-slot]').first()).toHaveText('08:00');
  await agenda.locator('[name=client_id]').selectOption({index:1});
  await agenda.locator('[data-form=job] [type=submit]').click();
  await expect(agenda.getByRole('status')).toContainText('fuera de los días');
  await agenda.locator('[data-slot]').first().click();
  await agenda.locator('[data-form=job] [type=submit]').click();
  await expect(agenda.locator('[data-job]')).toContainText('Belén');
  await page.goto('/?sandbox=beauty&view=settings&tab=industry');
  await expect(form.locator('[name=agenda_minutes]')).toHaveValue('30');
  await expect(form.locator('[value=stock]')).toBeChecked();
  await page.goto('/?sandbox=wine&view=settings&tab=industry');
  await expect(form.locator('.industry-option :checked')).toHaveCount(4);
  await form.locator('[value=pos]').uncheck();
  await form.locator('[value=purchases]').uncheck();
  for(const key of ['stock','purchases','sales'])await form.locator('[data-config='+key+']').click();
  await form.locator('[name=stock_depot]').fill('Salón "Principal"');
  await form.locator('[name=stock_minimum]').fill('4');
  for(const width of [1366,768,390,320]){
    await page.setViewportSize({width,height:820});
    await fits(page);
  }
  await form.locator('[type=submit]').click();
  await page.setViewportSize({width:1366,height:820});
  await page.reload();
  await expect(form.locator('[value=purchases]')).not.toBeChecked();
  await expect(page.locator('[data-view=purchases]')).toBeHidden();
  await page.locator('[data-view=operations]').click();
  await expect(page.locator('.ops-nav [data-module=pos]')).toHaveCount(0);
  await page.locator('.ops-nav [data-module=stock]').click();
  await expect(page.locator('#operationsView [name=depot]')).toHaveValue('Salón "Principal"');
  await expect(page.locator('#operationsView [name=minimum]')).toHaveValue('4');
  await page.goto('/?sandbox=wine&view=budgets');
  await expect(page.locator('#operationsView')).toBeVisible();
  await expect(page.locator('[data-view=budgets]')).toBeHidden();
});

test('dos artículos, dos ofertas, devolución sin facturar y conciliación por línea',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.goto('/?sandbox=wine&view=settings&tab=industry');
  const form=page.locator('#industryForm');
  await form.locator('[data-config=purchases]').click();
  await form.locator('[name=purchase_offers]').fill('2');
  await form.locator('[type=submit]').click();
  await page.locator('[data-view=operations]').click();
  await page.locator('.ops-nav [data-module=pos]').click();
  await page.locator('[data-pos=sample]').click();
  await page.locator('[data-catalog]').first().waitFor();
  await page.locator('[data-view=purchases]').click();
  const panel=page.locator('#purchasesView'),dlg=panel.locator('dialog');
  const action=key=>panel.locator('[data-po-action='+key+']').first().click();
  const op=key=>dlg.locator('[data-op='+key+']');
  const save=key=>op(key).locator('[type=submit]').click();
  for(const name of ['Bodega Oeste','Bodega Valle']){
    await action('supplier');
    await dlg.locator('[name=name]').fill(name);
    await save('vendor');
    await expect(panel.locator('.po-list')).toContainText(name);
  }
  await action('request');
  await action('add-line');
  for(const i of [0,1]){
    const line=dlg.locator('[data-request-line]').nth(i);
    await line.locator('[name=item_id]').selectOption({index:i+1});
    await line.locator('[name=quantity]').fill('3');
  }
  await save('request');
  await panel.locator('[data-order]').click();
  for(const i of [0,1]){
    const prices=op('quote').locator('[name=unit_price]');
    await prices.nth(0).fill(String(100+i));
    await prices.nth(1).fill('50');
    await save('quote');
    await expect(dlg.locator('.po-bid')).toHaveCount(i+1);
    if(!i)await expect(dlg.locator('[data-approve]')).toHaveCount(0);
  }
  await dlg.locator('[data-approve]').first().click();
  await op('receive').locator('[name=reference]').fill('R-1');
  await save('receive');
  await dlg.locator('.po-return summary').click();
  await op('return').locator('[name=quantity]').first().fill('1');
  await op('return').locator('[name=reference]').fill('D-1');
  await op('return').locator('[name=reason]').fill('Envase dañado');
  await save('return');
  const bill=op('bill');
  await expect(bill.locator('[name=quantity]').first()).toHaveValue('2');
  const price=bill.locator('[name=unit_price]').last();
  await price.fill('55');
  await expect(bill.locator('[data-mismatch]').last()).toBeVisible();
  await expect(bill.locator('[type=submit]')).toBeDisabled();
  for(const width of [1366,390,320]){
    await page.setViewportSize({width,height:820});
    await fits(page);
  }
  await price.fill('50');
  await bill.locator('[name=reference]').fill('F-231');
  await save('bill');
  await expect(dlg).toContainText('F-231');
  await expect(bill).toHaveCount(0);
  expect(await page.evaluate(()=>window.SC_APP.data.expenses.map(e=>Number(e.amount)))).toEqual([350]);
  await page.keyboard.press('Escape');
  await panel.locator('[data-tab=prices]').click();
  await expect(panel.locator('.po-list')).toContainText('Bodega');
  expect(errors).toEqual([]);
});

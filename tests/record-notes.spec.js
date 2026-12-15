import {test,expect} from '@playwright/test';

async function addNote(page,button,body){
  const pane=page.locator('.record-dialog[open]');
  await button.click();
  await expect(pane.locator('[data-timeline]')).toContainText('Todavía');
  await pane.locator('textarea').fill(body);
  await pane.locator('[type=submit]').click();
  await expect(pane.locator('.work-event')).toContainText(body);
  expect(await pane.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await pane.getByRole('button',{name:'Cerrar',exact:true}).click();
  await expect(pane).toHaveCount(0);
  await expect(button).toBeFocused();
}

test('cada ticket, arqueo y movimiento tiene respaldo independiente',async({page})=>{
  await page.setViewportSize({width:390,height:760});
  await page.goto('/?sandbox=wine&view=operations&module=pos');
  const view=page.locator('#operationsView'),pos=view.locator('.pos'),dlg=pos.locator('dialog');
  const click=k=>k==='cancel'?dlg.getByRole('button',{name:'Volver',exact:true}).click():pos.locator('[data-pos="'+k+'"]').click();
  const submit=()=>dlg.locator('[type=submit]').click();
  await click('sample');
  await click('open');await submit();
  const item=pos.locator('[data-add]').first();
  await item.click();await item.click();
  await click('pay');await click('all-card');await submit();
  await addNote(page,pos.locator('[data-pos=proof]'),'Se entregó la venta en mostrador');
  await click('cancel');await click('history');
  await pos.locator('summary').first().click();
  await addNote(page,pos.locator('[data-pos^=log-]'),'Fondo contado');
  await view.locator('.ops-nav [data-module=stock]').click();
  await addNote(page,view.locator('[data-movement]').first(),'Lote verificado');
});

test('el remito de compras no reemplaza el registro de recepción',async({page})=>{
  await page.goto('/?sandbox=wine&view=purchases');
  const panel=page.locator('#purchasesView'),dialog=panel.locator('dialog');
  await panel.locator('[data-po-action=request]').click();
  await dialog.locator('[name=subject]').fill('Mantenimiento mensual');
  await dialog.locator('[name=currency]').selectOption('USD');
  await dialog.locator('[type=submit]').click();
  await panel.locator('[data-order]').click();
  await addNote(page,dialog.locator('[data-po-action=log]'),'Se recibió el presupuesto');
  await expect(dialog).toContainText('0 de 1 recibidas');
});

test('la nota de agenda se conserva al reprogramar',async({page})=>{
  await page.goto('/?sandbox=practice&view=operations');
  const view=page.locator('#operationsView'),form=view.locator('[data-form=job]');
  const fill=async (selector,v)=>form.locator('[name='+selector+']').fill(v);
  const submit=()=>form.locator('[type=submit]').click();
  await view.locator('.ops-nav [data-module=agenda]').click();
  await form.locator('[name=client_id]').selectOption({index:1});
  await fill('professional','Ana');await fill('resource','A');
  await fill('starts_at','2028-01-10T10:00');await submit();
  await addNote(page,view.locator('[data-appointment]'),'Llamar para confirmar');
  await view.locator('[data-reschedule]').click();
  await fill('starts_at','2028-01-10T11:00');await submit();
  await view.locator('[data-appointment]').click();
  await expect(page.locator('.record-dialog .work-event').first()).toContainText(/Reprogramación.*10:00.*11:00/);
  await expect(page.locator('.record-dialog .work-event').last()).toContainText('Llamar para confirmar');
});

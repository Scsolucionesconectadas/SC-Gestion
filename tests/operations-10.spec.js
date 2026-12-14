import {test,expect} from '@playwright/test';
import {refundBreakdown} from '../assets/js/pos-data.js';

test('agenda por recurso y profesional con bloqueo, reprogramación y ausencia',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.goto('/?sandbox=practice&view=operations');
  const view=page.locator('#operationsView'),form=view.locator('[data-form=job]');
  const fill=async (selector,v)=>form.locator('[name='+selector+']').fill(v);
  const submit=()=>form.locator('[type=submit]').click();
  await view.locator('.ops-nav [data-module=agenda]').click();
  await view.locator('.schedule-block summary').click();
  await view.locator('[name=block_name]').fill('Ana');
  await view.locator('[name=block_start]').fill('2028-01-10T09:00');
  await view.locator('[name=block_minutes]').fill('60');
  await view.locator('[data-form=block] button').click();
  await expect(view.locator('[data-state=block]')).toContainText('Bloqueado');
  await form.locator('[name=client_id]').selectOption({index:1});
  await fill('professional','Ana');
  await fill('resource','A');
  await fill('starts_at','2028-01-10T09:45');
  await submit();
  await expect(view.getByRole('status')).toContainText('ya está reservado');
  await fill('starts_at','2028-01-10T10:00');
  await expect(view.locator('[data-slot]').first()).toBeVisible();
  await submit();
  await view.locator('[data-reschedule]').click();
  await fill('starts_at','2028-01-10T11:00');
  await submit();
  await expect(view.locator('[data-state=new]')).toContainText('11:00');
  await view.locator('[data-step=confirmed]').click();
  await view.locator('[data-step=missed]').click();
  await expect(view.locator('[data-state=cancelled]')).toContainText('No asistió');
  await view.locator('[data-professional]').selectOption('Ana');
  await view.locator('[data-job-date]').fill('2028-01-10');
  await expect(view.locator('.calendar-days [aria-pressed=true]')).toHaveCount(1);
  await view.locator('[data-state=block] [data-step=cancelled]').click();
  await expect(view.locator('[data-job]')).toHaveCount(2);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:780});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('reintegro parcial distribuye centavos sin superar la venta',()=>{
  const sale={card:100,transfer:65,cash:5,lines:[{item_id:'a',price:85,units:2}]};
  const first=refundBreakdown(sale,[1]);
  expect(first.ticket).toMatchObject({card:85,total:85,cash:0});
  sale.returned=first.returned;
  expect(()=>refundBreakdown(sale,[2])).toThrow();
  expect(refundBreakdown(sale,[1])).toMatchObject({complete:true,ticket:{card:15,transfer:65,cash:5}});
});

test('dos devoluciones sobre un ticket, reposición de inventario y responsable de depósito',async({page})=>{
  await page.goto('/?sandbox=wine&view=operations&module=pos');
  const view=page.locator('#operationsView'),pos=view.locator('.pos'),dlg=pos.locator('dialog');
  const click=k=>k==='cancel'?dlg.getByRole('button',{name:'Volver'}).click():pos.locator('[data-pos="'+k+'"]').click();
  const submit=()=>dlg.locator('[type=submit]').click();
  await click('sample');
  await click('open');await submit();
  const item=pos.locator('[data-add]').first();
  await item.click();await item.click();
  await click('pay');await click('all-card');await submit();
  await click('refund');
  await expect(dlg.locator('[name=qty0]')).toHaveValue('2');
  await dlg.locator('[name=qty0]').fill('1');
  await dlg.locator('[name=note]').fill('Primer reintegro');
  await submit();
  await expect(dlg).toContainText('DEV-');
  await click('cancel');await click('history');
  await pos.locator('summary').first().click();
  await pos.getByRole('button',{name:/^PV-/}).click();
  await expect(dlg).toContainText('Devolución parcial');
  await click('refund');
  await expect(dlg.locator('[name=qty0]')).toHaveAttribute('max','1');
  await dlg.locator('[name=note]').fill('Segundo reintegro');
  await submit();await click('cancel');
  await expect(pos.locator('.pos-history')).toContainText('2 devoluciones');
  await view.locator('.ops-nav [data-module=stock]').click();
  await expect(view.locator('[data-reconciled]')).toContainText('6 de 6');
  const open=view.locator('.depot-panel>button');
  await open.click();
  const lead=view.locator('[name=lead]').first();
  await lead.selectOption({index:1});
  const chosen=await lead.inputValue();
  await view.getByRole('button',{name:'Asignar',exact:true}).first().click();
  await open.click();
  await expect(lead).toHaveValue(chosen);
})

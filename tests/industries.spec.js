import {test, expect} from '@playwright/test';
import {industries, moduleIds, pilotProfile, recommend, templateFor} from '../assets/js/industries.js';

async function enter(page){
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(url => url.pathname === '/assets/js/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.SC_CONFIG = {};'}));
  await page.goto('/');
  await page.getByRole('button',{name:/Entrar a la demo/i}).click();
  await expect(page.locator('#appShell')).toBeVisible();
  return errors;
}
async function navigate(page,view){
  const button=page.locator(`[data-view="${view}"]`);
  if(!await button.isVisible() || await page.locator('#menuBtn').isVisible())await page.locator('#menuBtn').click();
  await button.click();
}
async function settings(page){
  await navigate(page,'settings');
  await page.locator('[data-settings-tab="industry"]').click();
  return page.locator('#industryForm');
}
async function apply(page,form){
  await form.getByText('Aplicar configuración').click();
  await expect(page.locator('#industryForm [type=submit]')).toBeDisabled();
}
const fits=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();

test('catálogo combinable con cupos del piloto y dependencias coherentes',()=>{
  expect(Object.keys(industries)).toHaveLength(42);
  for(const row of Object.values(industries)){
    const keys=recommend(pilotProfile('A'),[row.id]);
    expect(keys.sort()).toEqual([...row.suggested].sort());
    for(const key of keys)expect(moduleIds).toContain(key);
  }
  expect(recommend({...pilotProfile('A'),included:['sales']},['wine'])).toEqual([]);
  expect(templateFor(['beauty','cosmetics'],'stock').id).toBe('cosmetics');
});

test('estética con tienda, reserva, inventario, venta, baja y reactivación',async({page})=>{
  const errors=await enter(page);
  await expect(page.locator('[data-view="operations"]')).toBeHidden();
  let form=await settings(page);
  await form.locator('[name=sector]').selectOption('beauty');
  await form.locator('[name=extra]').selectOption('cosmetics');
  await expect(form.locator('[data-preview]')).toContainText('Marca, tono y presentación');
  await expect(form.locator('[value=stock]')).toBeDisabled();
  await apply(page,form);
  await navigate(page,'dashboard');
  await page.locator('#industryHome [data-module=agenda]').click();
  const view=page.locator('#operationsView');
  async function reserve(time){
    await view.locator('[name=client_id]').selectOption('demo-client');
    await view.locator('[name=title]').fill('Limpieza facial');
    await view.locator('[name=resource]').fill('Cabina 1');
    await view.locator('[name=starts_at]').fill(time);
    await view.getByText('Reservar turno').click();
  }
  await reserve('2027-02-03T09:00');
  await reserve('2027-02-03T09:15');
  await expect(view.getByRole('status')).toContainText('ya está reservado');
  await view.getByText('Confirmar turno').click();
  await view.getByText('Finalizar turno').click();
  await expect(view.locator('[data-step]')).toHaveCount(0);
  await view.locator('.ops-nav [data-module=stock]').click();
  await view.locator('[name=name]').fill('Crema de noche');
  await view.locator('[name=sku]').fill('AB-102');
  await view.getByLabel('Marca',{exact:true}).fill('Aurora');
  await view.getByLabel('Presentación',{exact:true}).fill('50 ml');
  await view.locator('[name=lot]').fill('L1');
  await view.locator('[name=minimum]').fill('2');
  await view.getByText('Crear producto').click();
  await view.locator('[data-stock-search]').fill('Aurora');
  await expect(view.locator('[data-product]')).toContainText('Aurora · 50 ml');
  await view.locator('[name=units]').fill('4');
  await view.getByText('Guardar movimiento').click();
  await view.locator('.ops-nav [data-module=sales]').click();
  await view.locator('[name=units]').fill('5');
  await view.locator('[name=unit_price]').fill('2500.75');
  await view.getByText('Registrar venta',{exact:true}).click();
  await expect(view.locator('p[role=status]')).toContainText('Stock insuficiente');
  await view.locator('[name=units]').fill('2');
  await view.getByText('Registrar venta',{exact:true}).click();
  await expect(view).toContainText('Ventas registradas · 1');
  await fits(page);
  form=await settings(page);
  await form.locator('[value=sales]').uncheck();
  await form.locator('[value=stock]').uncheck();
  await expect(form).toContainText('Se desactivan');
  await apply(page,form);
  await navigate(page,'operations');
  await expect(view.locator('[data-module=stock]')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button',{name:/Entrar a la demo/i}).click();
  form=await settings(page);
  await expect(form.locator('[name=sector]')).toHaveValue('beauty');
  await form.locator('[value=sales]').check();
  await expect(form.locator('[value=stock]')).toBeChecked();
  await apply(page,form);
  await navigate(page,'operations');
  await view.locator('.ops-nav [data-module=stock]').click();
  await expect(view).toContainText('2 u.');
  await expect(view).toContainText('Reponer');
  expect(errors).toEqual([]);
});

test('consultorio y oftalmología en móvil, teclado y operación por rol',async({page})=>{
  await page.setViewportSize({width:360,height:760});
  const errors=await enter(page);
  await navigate(page,'settings');
  await page.locator('[data-settings-tab=company]').focus();
  await page.keyboard.press('ArrowRight');
  const form=page.locator('#industryForm');
  await form.locator('[name=sector]').selectOption('ophthalmology');
  await form.locator('[name=extra]').selectOption('practice');
  await expect(form.locator('[data-preview]')).toContainText('Consultorio o sala de estudios');
  await fits(page);
  await apply(page,form);
  await navigate(page,'operations');
  const view=page.locator('#operationsView');
  await view.locator('[name=client_id]').selectOption('demo-person');
  await view.locator('[name=title]').selectOption({label:'Estudio oftalmológico'});
  await view.locator('[name=resource]').fill('Sala 2');
  await view.locator('[name=starts_at]').fill('2027-02-03T09:00');
  await view.getByText('Reservar turno').click();
  await expect(view.locator('article')).toContainText('Estudio oftalmológico');
  await view.locator('[data-job-date]').fill('2027-02-04');
  await expect(view.locator('[data-job-empty]')).toBeVisible();
  await view.locator('[data-clear-filter]').click();
  await view.locator('[data-job-search]').fill('Peralta');
  await view.getByText('Confirmar turno').click();
  await view.getByText('Registrar llegada').click();
  await expect(view.locator('[data-job-search]')).toHaveValue('Peralta');
  await expect(view.locator('[data-step=arrived]')).toHaveCount(0);
  await expect(view.locator('article')).toContainText('En espera');
  await view.getByText('Finalizar turno').click();
  await expect(view.locator('[data-step]')).toHaveCount(0);
  await fits(page);
  await page.evaluate(async()=>{
    const app=window.SC_APP;
    app.currentMembership.role='commercial';
    app.currentMembership.permission_overrides={'agenda.view':true,'agenda.write':false};
    await app.reload();
  });
  await expect(view.locator('form')).toHaveCount(0);
  await expect(view).toContainText('Solo lectura');
  await page.evaluate(async()=>{
    window.SC_APP.currentMembership.permission_overrides['agenda.view']=false;
    await window.SC_APP.reload();
  });
  await expect(page.locator('#dashboardView')).toBeVisible();
  await expect(page.locator('[data-view=operations]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('vinoteca y órdenes de trabajo con estados terminales',async({page})=>{
  const errors=await enter(page);
  const form=await settings(page);
  await form.locator('[name=sector]').selectOption('wine');
  await form.locator('[value=orders]').check();
  await apply(page,form);
  await navigate(page,'operations');
  const view=page.locator('#operationsView');
  await expect(view).toContainText('Bodega, cepa y añada');
  await view.getByLabel('Bodega',{exact:true}).fill('Los Andes');
  await view.getByLabel('Cepa',{exact:true}).fill('Malbec');
  await view.getByLabel('Añada',{exact:true}).fill('2025');
  await view.locator('[name=name]').fill('Reserva');
  await view.locator('[name=sku]').fill('RV-25');
  await view.getByText('Crear producto').click();
  await expect(view.locator('[data-product]')).toContainText('Los Andes · Malbec · 2025');
  await view.locator('[data-module=orders]').click();
  await view.locator('[name=client_id]').selectOption('demo-client');
  await view.locator('[name=title]').fill('Preparar pedido');
  await view.locator('[name=resource]').fill('Equipo A');
  await view.locator('[name=starts_at]').fill('2027-02-03T09:00');
  for(const name of ['Crear orden','Iniciar trabajo','Marcar lista','Marcar entregada'])await view.getByText(name,{exact:true}).click();
  await expect(view.locator('article')).toContainText('Entregada');
  await expect(view.locator('[data-step]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

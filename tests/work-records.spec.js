import {test,expect} from '@playwright/test';
import {firstResponse} from '../assets/js/service-rules.js';

const config='/?sandbox=services&view=settings&tab=service';
test('primera respuesta sigue los días y horas de atención de la empresa',()=>{
  const app={activeOrganization:{timezone:'America/Argentina/Buenos_Aires',settings:{work:{hours:2}}},
    data:{industry:{agenda_open:9,agenda_close:17,agenda_days:5}}};
  const ticket={created_at:'2026-12-11T19:00:00Z'};
  expect(firstResponse(app,ticket,new Date('2026-12-14T12:30:00Z'))).toBe('Quedan 0 h 30 min');
  expect(firstResponse(app,ticket,new Date('2026-12-14T14:00:00Z'))).toBe('Plazo excedido · 1 h 00 min');
  ticket.first_response_at='2026-12-14T13:00:00Z';
  expect(firstResponse(app,ticket)).toContain('En plazo');
});

test('una orden exige parte y evidencia en la misma visita antes de la entrega',async({page})=>{
  await page.goto(config);
  await page.check('#serviceRules [value=acceptance]');
  await page.fill('#serviceRules [name=template]','Describí la visita y el resultado');
  await page.click('#serviceRules button');
  await page.reload();
  await expect(page.locator('#serviceRules [value=acceptance]')).toBeChecked();
  await page.goto('/?sandbox=services&view=operations');
  const view=page.locator('#operationsView'),form=view.locator('[data-form=job]');
  await view.locator('[data-module=orders]').click();
  await form.locator('[name=client_id]').selectOption({index:1});
  await form.locator('[name=title]').fill('Instalación de prueba');
  await form.locator('[name=resource]').fill('Equipo técnico');
  await form.locator('[name=starts_at]').fill('2027-02-01T09:30');
  await form.locator('[type=submit]').click();
  const job=view.locator('[data-job]').first();
  await job.locator('[data-step=started]').click();
  await job.locator('[data-step=ready]').click();
  await job.locator('[data-step=done]').click();
  await expect(view).toContainText('requisito de entrega');
  await job.locator('[data-order-log]').click();
  const dlg=view.locator('.work-dialog');
  await expect(dlg.locator('textarea')).toHaveAttribute('placeholder','Describí la visita y el resultado');
  await dlg.locator('textarea').fill('Conexión comprobada');
  await dlg.locator('[name=minutes]').fill('90');
  await dlg.locator('[name=supplies]').fill('2 conectores');
  await dlg.locator('[name=signed_by]').fill('Persona de prueba');
  const data=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
  await dlg.locator('[type=file]').setInputFiles({name:'visita.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await dlg.locator('[type=submit]').click();
  await expect(dlg.locator('[data-progress]')).toContainText('90 min reales · Requisito cubierto');
  const download=page.waitForEvent('download');
  await dlg.locator('[data-visit-pdf]').click();
  expect((await download).suggestedFilename()).toMatch(/^PS-[A-F0-9]{8}\.pdf$/);
  await dlg.locator('[data-proof]').click();
  await expect(dlg.locator('img')).toBeVisible();
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:675});
    expect(await dlg.evaluate(el=>el.querySelector('.work-body').scrollWidth-el.querySelector('.work-body').clientWidth)).toBeLessThanOrEqual(1);
  }
  await dlg.getByText('Cerrar',{exact:true}).click();
  await job.locator('[data-step=done]').click();
  await expect(job).toContainText('Entregada');
  await job.locator('[data-order-log]').click();
  await expect(dlg.locator('form')).toHaveCount(0);
  await expect(dlg).toContainText('Conexión comprobada');
});

test('mesa separa notas, respuesta del equipo y texto confirmado para el portal',async({page})=>{
  await page.goto(config);
  await page.fill('#serviceRules [name=categories]','Redes\nredes');
  await page.click('#serviceRules button');
  await expect(page.locator('#serviceRules [role=status]')).toContainText('repetidos');
  await page.fill('#serviceRules [name=categories]','Redes\nInstalación');
  await page.click('#serviceRules button');
  await page.goto('/?sandbox=services&view=support');
  const root=page.locator('#supportView'),editor=root.locator('dialog');
  await root.locator('[data-create]').click();
  await expect(editor.locator('[name=category]')).toHaveValue('Redes');
  await editor.locator('[name=subject]').fill('No abre el sistema');
  await editor.locator('[name=description]').fill('Revisar red');
  await editor.locator('[type=submit]').click();
  await root.locator('[data-ticket]').first().click();
  await editor.locator('[data-pane=team]').click();
  await editor.locator('[data-work-log] textarea').fill('Análisis reservado');
  await editor.locator('[data-work-log] [type=submit]').click();
  await expect(editor.locator('.work-event')).toContainText('Análisis reservado');
  await editor.locator('[data-pane=portal]').click();
  const share=editor.locator('[data-portal-reply]');
  await share.locator('textarea').fill('Versión anterior');
  await share.locator('[type=submit]').click();
  await share.locator('textarea').fill('Ya podés probar.');
  await expect(share.locator('[data-review]')).toBeHidden();
  await share.locator('[type=submit]').click();
  await expect(share.locator('[data-review]')).toContainText('Ya podés probar.');
  await share.locator('[data-confirm-reply]').click();
  await expect(editor).not.toBeVisible();
  const messages=await page.evaluate(()=>SC_APP.data.supportMessages.filter(x=>x.portal_visible).map(x=>x.message));
  expect(messages).toEqual(['Ya podés probar.']);
  await root.locator('[data-ticket]').first().click();
  await expect(editor).toContainText('Compartido en el portal');
});

test('proyecto conserva la bitácora y muestra carga y estimaciones faltantes',async({page})=>{
  await page.goto('/?sandbox=services&view=projects');
  await page.locator('[data-enter-project]').first().click();
  const root=page.locator('#projectSpace');
  await root.locator('[data-section=team]').click();
  await root.locator('textarea').fill('Revisión del prototipo');
  await root.locator('[type=submit]').click();
  await expect(root.locator('.work-event')).toContainText('Revisión del prototipo');
  await page.reload();
  await expect(root.locator('.work-event')).toHaveCount(1);
  await page.evaluate(()=>{
    const list=SC_APP.data.workEntries;
    for(let i=1;i<=100;i++)list.push({...list[0],id:'early-'+i,body:'Movimiento '+i,created_at:new Date(200000-i).toISOString()});
  });
  await root.locator('[data-refresh-log]').click();
  await expect(root.locator('.work-event')).toHaveCount(100);
  await root.locator('[data-more-work]').click();
  await expect(root.locator('.work-event')).toHaveCount(101);
  await expect(root.locator('.work-event').last()).toContainText('Movimiento 100');
  await expect(root.locator('[data-more-work]')).toBeHidden();
  await root.evaluate(el=>{
    const a=SC_APP,project_id=el.dataset.id,organization_id=a.activeOrganization.id;
    const t={project_id,organization_id,status:'pendiente',assigned_to:a.currentUser.id,due_at:new Date().toISOString()};
    a.data.tasks.push({...t,id:'t-1',estimated_minutes:2700},{...t,id:'t-2'},{...t,id:'t-3',estimated_minutes:3000,organization_id:'otra'});
  });
  await root.locator('[data-section=load]').click();
  await expect(root).toContainText('5 h sobre la referencia');
  await expect(root).toContainText('1 sin estimación');
  await page.goto('/?sandbox=wine&view=settings&tab=service');
  await expect(page.locator('#serviceRules [name=categories]')).toHaveValue(/Consulta/);
});

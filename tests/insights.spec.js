import {test,expect} from '@playwright/test';

const url='/?sandbox=services&view=reports';
test('saldos, vista previa, confirmación, historial y acceso al comprobante',async({page})=>{
  await page.goto(url);
  const panel=page.locator('#insightPanel'),rule=panel.locator('.ins-rule');
  await panel.getByLabel('Informe',{exact:true}).selectOption('billing');
  await expect(panel.locator('.ins-numbers')).toContainText('ARS 320.000,00');
  await rule.locator('summary').click();
  await rule.locator('select').selectOption('expand');
  await rule.locator('input').fill('2');
  await rule.getByText('Vista previa').click();
  await expect(panel.locator('.ins-confirm')).toContainText('Simulación · 2');
  await expect(panel.locator('.ins-row')).toHaveCount(2);
  await expect(panel.locator('.ins-row').last()).toContainText('ARS 200.000,00');
  for(const width of [1366,768,390,320]){
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
      ...Array.from(document.querySelectorAll('#insightPanel,.ins-body,.ins-bar'),e=>e.scrollWidth-e.clientWidth)))).toBeLessThanOrEqual(1);
  }
  await rule.locator('input').fill('3');
  await expect(panel.locator('.ins-confirm')).toHaveCount(0);
  await panel.getByText('Actualizar',{exact:true}).click();
  await expect(rule).toContainText('Desactivada');
  await rule.locator('summary').click();
  await rule.locator('select').selectOption('expand');
  await rule.getByText('Vista previa').click();
  await rule.getByText('Confirmar y guardar').click();
  await expect(panel).toContainText('Regla guardada');
  await page.reload();
  await panel.getByLabel('Informe',{exact:true}).selectOption('billing');
  await expect(panel.locator('.ins-alert')).toContainText('Umbral alcanzado');
  await expect(panel.locator('.ins-row').first()).toBeVisible();
  await panel.getByText('Mi actividad').click();
  await expect(panel).toContainText('Regla guardada');
  await expect(panel).not.toContainText('Distrito Norte');
  await panel.getByText('Volver al informe').click();
  await panel.getByText('Ver detalle').first().click();
  await expect(page.locator('#billingView')).toBeVisible();
  await expect(page.locator('[data-invoice-source]:focus')).toHaveCount(1);
});

test('períodos, fechas faltantes, paginación y búsqueda local por intención',async({page})=>{
  await page.goto(url);
  const panel=page.locator('#insightPanel');
  await expect(panel.locator('.ins-numbers')).toBeVisible();
  await page.evaluate(()=>{
    const app=window.SC_APP;
    app.data.clients=Array.from({length:10},(_,i)=>({id:String(i),organization_id:i===9?'otra':app.activeOrganization.id,
      business_name:'Cuenta '+i,created_at:i===8?null:new Date(Date.now()-(i===7?9:1)*86400000).toISOString(),status:'active'}));
  });
  await panel.getByLabel('Informe',{exact:true}).selectOption('clients');
  await panel.getByLabel('Período',{exact:true}).selectOption('7');
  await expect(panel.locator('.ins-bars b')).toHaveText(['7','1']);
  await expect(panel).toContainText('1 fuera del período');
  await panel.getByText('Ver registros',{exact:false}).click();
  await expect(panel.locator('.ins-row')).toHaveCount(6);
  await panel.getByText('Siguiente').click();
  await expect(panel.locator('.ins-row')).toHaveCount(1);
  await expect(panel).toContainText('Cuenta 6');
  await panel.getByLabel('Informe',{exact:true}).selectOption('tasks');
  await expect(panel).toContainText('No hay registros');
  await page.locator('#helpOpen').click();
  await page.locator('#helpQuery').fill('¿Qué clientes tienen pagos pendientes?');
  await page.locator('#helpQuery').press('Enter');
  await expect(page.locator('#helpAnswer')).toContainText('ARS 320.000,00');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.SC_APP.data.collectionsUnavailable=true});
  await panel.getByLabel('Informe',{exact:true}).selectOption('billing');
  await expect(panel.getByRole('alert')).toContainText('Faltan datos');
  await expect(panel.locator('.ins-numbers')).toHaveCount(0);
});

test('la RPC recibe claves fijas, ignora respuestas tardías y falla sin exponer datos locales',async({page})=>{
  await page.goto(url);
  await expect(page.locator('.ins-numbers')).toBeVisible();
  const info=await page.evaluate(async()=>{
    const {mountInsight}=await import('/assets/js/insights.js?v=20261214v');
    const {queryInsight}=await import('/assets/js/insight-data.js?v=20261214v');
    let resolve,valid=true,call;
    const app={...window.SC_APP,mode:'supabase',supabase:{rpc(name,args){
      call=[name,args];return {abortSignal:()=>new Promise(done=>{resolve=done})};
    }}};
    const root=document.createElement('div');
    const live=mountInsight(app,root,()=>valid,'billing');
    resolve({data:{day:'2026-12-14',total:1,rows:[{record_id:'solo-servidor',title:'Factura del servidor',
      amount:25,currency:'USD',detail:'Saldo pendiente',ref_date:'2026-12-01'}],money:{USD:25},undated:0}});
    await new Promise(r=>setTimeout(r,0));
    const remote=root.textContent;
    live();
    const stop=mountInsight(app,root,()=>valid,'billing');
    const submitted=JSON.parse(JSON.stringify(call));
    valid=false;
    resolve({data:{day:'2026-12-14',total:1,rows:[{title:'PRIVADO'}],money:{},undated:0}});
    await new Promise(r=>setTimeout(r,0));
    const late=root.textContent;stop();
    const failures=[];
    for(const response of [{error:{code:'42501',message:'PRIVADO'}},{data:{total:2,rows:[]}},
      {error:{code:'40001'}},{error:{message:'insight_limit'}}]){
      const task=queryInsight(app,{op:'help',subject:'billing'});
      resolve(response);
      failures.push(await task.catch(e=>e.message));
    }
    app.currentMembership={...app.currentMembership,active:false};
    failures.push(await queryInsight(app,{op:'help',subject:'billing'}).catch(e=>e.message));
    return {submitted,remote,late,failures,org:app.activeOrganization.id};
  });
  expect(info.submitted).toEqual(['company_insight',{org:info.org,subject:'billing',op:'help',idx:0,span:0}]);
  expect(info.remote).toContain('Factura del servidor');
  expect(info.remote).toContain('USD 25,00');
  expect(info.remote).not.toContain('Distrito Norte');
  expect(info.late).not.toContain('PRIVADO');
  expect(info.failures).toEqual(['denied','incomplete','stale_rule','limit','denied']);
});

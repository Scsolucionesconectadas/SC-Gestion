import {test,expect} from '@playwright/test';

// Run complete journeys against isolated companies. No login, email provider or hosted data.
test.beforeEach(async({page})=>{
  test.setTimeout(60000);
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*.supabase.co/**',route=>{errors.push('Unexpected external request');return route.abort()});
  page.pilotErrors=errors;
});
test.afterEach(async({page})=>expect(page.pilotErrors).toEqual([]));

const view=(p,key)=>p.locator('[data-view="'+key+'"]').click();
const field=(root,key)=>root.locator('[name="'+key+'"]');
const submit=root=>root.locator('button[type=submit],button.btn-primary:not([type])').last().click();
const ops=p=>p.locator('#operationsView');
const tab=(p,key)=>ops(p).locator('.ops-nav [data-module="'+key+'"]').click();

async function issue(page,number,amount){
  const form=page.locator('#actionForm');
  await expect(field(form,'status')).toHaveValue('draft');
  await field(form,'internal_number').fill(number);
  await field(form,'total').fill(amount);
  await field(form,'status').selectOption('issued');
  await submit(form);
  await expect(page.locator('#actionModal')).toBeHidden();
}

async function collect(page,number,amount,left){
  const row=page.locator('#invoiceRows tr').filter({hasText:number});
  await row.locator('[data-payment]').click();
  const form=page.locator('#actionForm');
  await field(form,'amount').fill(amount);
  await field(form,'reference').fill('Caja-'+amount);
  await submit(form);
  await expect(row.locator('.invoice-amounts small').last()).toContainText(left);
  if(left==='0')await expect(row.locator('[data-payment]')).toHaveCount(0);
}

test('SC · oportunidad, presupuesto, conversión, proyecto y cobro conciliado',async({page})=>{
  await page.goto('/?sandbox=services&view=prospects');
  await page.locator('#quickCreateBtn').click();
  await page.locator('[data-quick-create=prospect]').click();
  await page.locator('#businessName').fill('Mercado Sur');
  await page.locator('#needInterest').fill('Automatizar el ingreso de pedidos');
  await submit(page.locator('#prospectForm'));
  await view(page,'budgets');
  await page.locator('#newBudgetBtn').click();
  const form=page.locator('#budgetForm'),project='Pedidos integrados';
  await form.locator('[data-header=prospect_id]').selectOption({label:'Mercado Sur'});
  await form.locator('[data-header=project_name]').fill(project);
  await form.locator('[data-header=scope]').fill('Integración y capacitación');
  await form.locator('[data-header=tax_percent]').fill('0');
  for(const [key,value] of Object.entries({description:'Integración',quantity:'8',unit_cost:'10000',margin_percent:'25'}))
    await form.locator('[data-item-field="'+key+'"]').first().fill(value);
  await submit(form);
  const row=page.locator('#budgetRows tr').filter({hasText:project});
  await expect(row).toContainText('100.000');
  async function status(value){
    await row.locator('[data-quote-edit]').click();
    await form.locator('[data-header=status]').selectOption(value);
    await submit(form);
    await expect(page.locator('#budgetModal')).toBeHidden();
  }
  await status('aprobada');
  await status('enviada');
  const insight=page.locator('#insightPanel');
  await view(page,'reports');
  await insight.getByLabel('Informe',{exact:true}).selectOption('quotes');
  await insight.getByLabel('Período',{exact:true}).selectOption('7');
  await expect(insight.locator('.ins-numbers strong')).toHaveText('1');
  await view(page,'budgets');
  await status('aceptada');
  await row.locator('[data-convert]').click();
  await page.locator('[data-conversion-next]').click();
  await page.locator('[data-conversion-next]').click();
  await page.locator('[data-conversion-finish]').click();
  await expect(page.locator('#conversionModal')).toBeHidden();
  await view(page,'projects');
  await page.getByRole('button',{name:project,exact:true}).click();
  await expect(page.locator('.project-file [data-task-open]')).toHaveCount(3);
  await page.locator('[data-project-invoice]').click();
  await expect(page.locator('#actionForm [name=client_id] option:checked')).toHaveText('Mercado Sur');
  await expect(page.locator('#actionForm [name=project_id] option:checked')).toHaveText(project);
  await issue(page,'INT-PILOTO','100000');
  await view(page,'billing');
  await collect(page,'INT-PILOTO','40000','60.000');
  await view(page,'reports');
  await insight.getByLabel('Informe',{exact:true}).selectOption('billing');
  await expect(insight.locator('.ins-numbers')).toContainText('380.000');
  await view(page,'billing');
  await collect(page,'INT-PILOTO','60000','0');
  await page.reload();
  await view(page,'clients');
  await expect(page.locator('#clientRows tr').filter({hasText:'Mercado Sur'})).toHaveCount(1);
  await view(page,'projects');
  await page.getByRole('button',{name:project,exact:true}).click();
  await expect(page.locator('.project-file')).toContainText('INT-PILOTO');
  await expect(page.locator('.project-file')).toContainText('100.000');
  await page.keyboard.press('Escape');
  await view(page,'reports');
  await insight.getByLabel('Informe',{exact:true}).selectOption('billing');
  await expect(insight.locator('.ins-numbers')).toContainText('320.000');
});

async function openPilot(page,key){
  await page.goto('/?sandbox='+key+'&view=operations');
  await expect(page.locator('#organizationSelect')).toHaveValue('demo-'+key);
  const route=page.locator('.pilot-route');
  await route.locator('summary').click();
  await expect(route.locator('li').first()).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize({width:1280,height:900});
  await route.locator('summary').click();
}

async function registerJob(page,key,time){
  const form=ops(page).locator('[data-form=job]');
  await field(form,'client_id').selectOption({index:1});
  if(key==='practice'||key==='medical'){
    await field(form,'title').selectOption({label:time.endsWith('11:00')?'Control':key==='practice'?'Estudio oftalmológico':'Consulta'});
  }else await field(form,'title').fill(key==='beauty'?'Limpieza facial':'Cambio de pantalla');
  await field(form,'resource').fill('Recurso 1');
  await field(form,'starts_at').fill(time);
  await submit(form);
  await expect(ops(page).locator('[data-state=new]')).toHaveCount(1);
}
async function completeJob(page,steps){
  const job=ops(page).locator('[data-job]').first();
  await expect(job.locator('[data-job-invoice]')).toHaveCount(0);
  for(const state of steps)await job.locator('[data-step='+state+']').click();
  await expect(job).toHaveAttribute('data-state','done');
}
async function billJob(page){
  await ops(page).locator('[data-job-invoice]').click();
  const form=page.locator('#actionForm');
  await expect(form.locator('[name=client_id] option:checked')).toContainText('Lucía');
  await expect(field(form,'description')).toHaveValue('');
  await expect(field(form,'total')).toHaveValue('');
  await issue(page,'INT-SERVICIO','10000');
  await view(page,'billing');
  await collect(page,'INT-SERVICIO','10000','0');
}

test('taller · recepción, trabajo, entrega y pago',async({page})=>{
  await openPilot(page,'workshops');
  await tab(page,'orders');
  await registerJob(page,'workshops','2028-01-10T09:00');
  await ops(page).locator('[data-step=started]').click();
  await ops(page).locator('[data-step=ready]').click();
  await page.locator('#helpOpen').click();
  await page.locator('[data-question=orders]').click();
  await expect(page.locator('#helpAnswer .ins-numbers strong')).toHaveText('1');
  await page.keyboard.press('Escape');
  await completeJob(page,['done']);
  await billJob(page);
});

for(const key of ['medical','practice']){
  test((key==='medical'?'consultorio · turno, recepción y pago':'oftalmología · estudio y reserva de control'),async({page})=>{
    await openPilot(page,key);
    const panel=ops(page);
    await expect(panel.locator('.ops-nav [data-module]')).toHaveCount(1);
    await expect(page.locator('[data-view=purchases]')).toBeHidden();
    if(key==='medical')await expect(field(panel,'title').locator('option')).toHaveCount(2);
    await registerJob(page,key,'2028-01-10T09:00');
    await page.locator('#helpOpen').click();
    await page.locator('[data-question=agenda]').click();
    await expect(page.locator('#helpAnswer .ins-numbers strong')).toHaveText('1');
    await expect(page.locator('#helpAnswer')).not.toContainText(/Lucía|Peralta|oftalmológico/i);
    await page.keyboard.press('Escape');
    await completeJob(page,['confirmed','arrived','done']);
    if(key==='medical'){
      await billJob(page);
      await page.goto('/?sandbox=practice&view=operations');
      await expect(ops(page).locator('[data-form=job]')).toBeVisible();
      await expect(ops(page).locator('[data-job]')).toHaveCount(0);
      await view(page,'billing');
      await expect(page.locator('#invoiceRows')).not.toContainText('INT-SERVICIO');
    }else{
      await registerJob(page,key,'2028-01-17T11:00');
      await page.reload();
      await expect(panel.locator('[data-state=new]')).toContainText('Control');
      await expect(panel.locator('[data-state=done]')).toContainText('Estudio oftalmológico');
    }
  });
}

async function purchase(page){
  await view(page,'purchases');
  const panel=page.locator('#purchasesView'),dialog=panel.locator('dialog');
  const action=key=>panel.locator('[data-po-action='+key+']').first().click();
  const save=op=>dialog.locator('[data-op='+op+'] [type=submit]').click();
  await action('supplier');
  await field(dialog,'name').fill('Mayorista de prueba');
  await save('vendor');
  await action('request');
  await field(dialog,'item_id').selectOption({index:1});
  await field(dialog,'quantity').fill('3');
  await save('request');
  await panel.locator('[data-order]').click();
  await field(dialog,'unit_price').fill('1000');
  await save('quote');
  await dialog.locator('[data-approve]').first().click();
  await field(dialog.locator('[data-op=receive]'),'reference').fill('R-1');
  await save('receive');
  await expect(dialog.locator('[data-op=receive]')).toHaveCount(0);
  await field(dialog.locator('[data-op=bill]'),'reference').fill('FAC-001');
  await save('bill');
  await expect(dialog).toContainText('Pendiente de pago');
  await action('cash');
  await expect(page.locator('#treasury')).toContainText('FAC-001');
  await view(page,'operations');
  await tab(page,'stock');
}

async function sell(page){
  await tab(page,'pos');
  const pos=ops(page).locator('.pos'),dialog=pos.locator('dialog[open]');
  const click=action=>pos.locator('[data-pos="'+action+'"]:visible').first().click();
  const save=()=>dialog.locator('[type=submit]').click();
  await pos.locator('[data-catalog]').first().click();
  await field(dialog,'price').fill('2500');
  await save();
  await click('open');
  await field(dialog,'opening').fill('100');
  await save();
  await pos.locator('.pos-products [data-add]').click();
  await click('pay');
  await field(dialog,'cash').fill('2500');
  await save();
  await expect(dialog.locator('h3')).toContainText('PV-');
  await click('cancel');
  await click('close');
  await field(dialog,'counted').fill('2600');
  await save();
  await expect(pos.locator('[data-pos=close]')).toHaveCount(0);
}

for(const key of ['beauty','cosmetics','wine']){
  test(key+' · ingreso, venta, arqueo, stock mínimo y persistencia',async({page})=>{
    page.on('dialog',d=>d.accept());
    await openPilot(page,key);
    const panel=ops(page),wine=key==='wine';
    if(key==='beauty'){
      await registerJob(page,key,'2028-01-10T09:00');
      await completeJob(page,['confirmed','done']);
    }else await expect(panel.locator('.ops-nav [data-module=agenda]')).toHaveCount(0);
    await tab(page,'stock');
    const item=panel.locator('[data-form=item]');
    await field(item,'name').fill(wine?'Reserva':'Crema');
    await field(item,'sku').fill('SKU-01');
    await field(item,'lot').fill('L001');
    await field(item,'minimum').fill('2');
    const variants=wine?['Los Andes','Malbec','2025']:['Aurora','Natural','50 ml'];
    for(const [i,v] of variants.entries())await field(item,'variant').nth(i).fill(v);
    await submit(item);
    await expect(panel.locator('[data-product]')).toContainText(variants.join(' · '));
    if(key==='beauty'){
      const movement=panel.locator('[data-form=movement]');
      await field(movement,'units').fill('3');
      await submit(movement);
    }else await purchase(page);
    await expect(panel.locator('[data-product]')).toContainText('3 u.');
    await sell(page);
    await page.reload();
    await tab(page,'stock');
    await expect(panel.locator('[data-product]')).toContainText('2 u.');
    await page.locator('#helpOpen').click();
    await page.locator('[data-question=stock]').click();
    const answer=page.locator('#helpAnswer');
    await expect(answer.locator('.ins-numbers strong')).toHaveText('1');
    await expect(answer).toContainText('L001');
    await expect(answer).toContainText('2 u. / mínimo 2');
  });
}

test('accesos · cancelar, pausar el módulo o revocar la escritura impide emitir desde el proyecto',async({page})=>{
  await page.goto('/?sandbox=services&view=projects');
  const open=()=>page.locator('#projectGrid [data-project-open]').first().click(),prepare=page.locator('[data-project-invoice]');
  const form=page.locator('#actionForm');
  await open();
  await prepare.click();
  await form.getByText('Cancelar').click();
  await expect(page.locator('#actionModal')).toBeHidden();
  await open();
  await prepare.click();
  await field(form,'total').fill('10200');
  await field(form,'status').selectOption('issued');
  await page.evaluate(()=>window.SC_APP.data.industry.paused_modules.push('billing'));
  await submit(form);
  await expect(form).toBeVisible();
  await page.keyboard.press('Escape');
  await open();
  await expect(prepare).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    const app=window.SC_APP;
    app.data.industry.paused_modules=app.data.industry.paused_modules.filter(k=>k!=='billing');
    app.currentMembership.role='accounting';
    app.currentMembership.permission_overrides={'projects.view':true,'clients.view':true,'billing.view':true,'billing.write':true};
  });
  await open();
  await prepare.click();
  await field(form,'total').fill('10200');
  await field(form,'status').selectOption('issued');
  await page.evaluate(()=>window.SC_APP.currentMembership.permission_overrides['billing.write']=false);
  await submit(form);
  await expect(form).toBeVisible();
  await page.keyboard.press('Escape');
  await open();
  await expect(prepare).toHaveCount(0);
  expect(await page.evaluate(()=>window.SC_APP.data.invoices.length)).toBe(2);
});

import {test,expect} from '@playwright/test';

const settings='/?sandbox=services&view=settings&tab=commercial';
async function start(page,view='budgets'){
  await page.route('**/*.supabase.co/**',route=>route.abort());
  await page.goto('/?sandbox=services&view='+view);
  await page.locator('#appShell').waitFor();
  expect(await page.evaluate(()=>SC_APP.mode)).toBe('demo');
}

test('Cliente 360 mantiene contactos y notas de una venta sin proyecto vinculada a un cliente existente',async({page})=>{
  await start(page);
  await page.evaluate(()=>{
    const a=SC_APP,d=a.data,source=d.prospects[0],q=d.proposals[0];
    const client={...d.clients[0],business_name:'Servicios del Parque',id:'previo',source_prospect_id:null,source_proposal_id:null};
    d.clients.unshift(client);
    d.proposals.unshift({...q,id:'venta',converted_project_id:null,converted_client_id:client.id,prospect_id:source.id,document_code:'PRE-102'});
    d.interactions.unshift({id:'prueba',prospect_id:source.id,organization_id:a.activeOrganization.id,result:'Revisión en planta',happened_at:new Date().toISOString()});
    d.interactions.unshift({...d.interactions[0],organization_id:'otra',result:'Otra organización'});
    a.saveDemo();
  });
  await page.reload();
  await page.evaluate(()=>SC_APP.setView('clients'));
  await page.locator('#clientRows [data-client-open=previo]').click();
  await expect(page.locator('#client360Body')).toContainText('Revisión en planta');
  await page.locator('#client360Body [data-sales]').click();
  const book=page.locator('.sales-file');
  await expect(book).toContainText('Revisión en planta');
  await expect(book).not.toContainText('Otra organización');
  await book.locator('[data-sales-tab=team]').click();
  await book.locator('[data-log-at]').filter({hasText:'Oportunidad'}).first().click();
  await book.locator('textarea').fill('El equipo revisará los requisitos.');
  await book.locator('[type=submit]').click();
  await expect(book.locator('.work-event')).toHaveCount(1);
  await book.locator('[data-log-at]').first().click();
  await expect(book.locator('.work-event')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(book).toHaveCount(0);
  await expect(page.locator('#client360Modal')).toBeVisible();
});

test('el filtro por vencimiento usa la última versión y el umbral de cada empresa',async({page})=>{
  await start(page,'pipeline');
  await page.evaluate(()=>{
    const a=SC_APP,q=a.data.proposals[0],lead={...a.data.prospects[0],id:'pendiente',business_name:'Taller Centro',status:'Prospecto'};
    a.data.prospects.push(lead);
    const data={...q,document_code:'PRE-90',converted_client_id:null,converted_project_id:null,prospect_id:lead.id,status:'enviada'};
    a.data.proposals.push({...data,id:'old',version:1,valid_until:'2000-01-01'},
      {...data,id:'new',version:2,valid_until:new Date(Date.now()+2*86400000).toISOString().slice(0,10)});
    a.saveDemo();
  });
  await page.goto(settings);
  await page.fill('#commercialSettingsForm [name=quote_alert_days]','4');
  await page.locator('#commercialSettingsForm [name=quote_annexes]').uncheck();
  await page.locator('#commercialSettingsForm [type=submit]').click();
  await page.goto('/?sandbox=services&view=pipeline');
  await expect(page.locator('#pipelineSales')).toContainText('Vencen en 4 días');
  await page.locator('#pipelineSales [data-sales-filter=expired]').click();
  await expect(page.locator('#kanban')).not.toContainText('Taller Centro');
  await page.locator('#pipelineSales [data-sales-filter=due]').click();
  await expect(page.locator('#kanban')).toContainText('Taller Centro');
  await page.evaluate(()=>SC_APP.setView('followups'));
  await page.locator('#followSales [data-sales-filter=due]').click();
  await expect(page.locator('#followupGroups')).toContainText('Taller Centro');
  await page.locator('#followupGroups [data-sales]').first().click();
  await expect(page.locator('.sales-file')).toContainText('Taller Centro');
  await page.locator('[data-exit]').click();
  await page.evaluate(()=>SC_APP.setView('budgets'));
  await page.locator('#budgetRows [data-mail-id=new]').click();
  await page.check('#emailComposerForm [name=include_quote]');
  await expect(page.locator('#emailComposerForm [name=annexes]')).toHaveCount(0);
});

test('el borrador conserva el PDF y los anexos elegidos sin incluir archivos internos',async({page})=>{
  await start(page);
  const book=page.locator('.sales-file'),form=page.locator('#emailComposerForm');
  const attach=name=>({name,mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\\nPrueba local')});
  await page.locator('#budgetRows [data-sales]').first().click();
  await book.locator('[data-sales-tab=team]').click();
  await book.locator('textarea').fill('Nota interna confidencial');
  await book.locator('input[type=file]').setInputFiles(attach('privado.pdf'));
  await book.locator('[type=submit]').click();
  await expect(book.locator('.work-event')).toContainText('privado.pdf');
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:760});
    expect(await book.locator('.work-body').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await book.locator('[data-exit]').click();
  await page.locator('#budgetRows [data-mail-kind=proposal]').first().click();
  await form.locator('[name=to]').fill('piloto@example.invalid');
  await form.locator('[name=include_quote]').check();
  const files=form.locator('[name=annexes]');
  await files.setInputFiles([attach('Uno.pdf'),attach('Dos.pdf'),attach('Tres.pdf')]);
  await form.locator('[value=draft]').click();
  await expect(form.locator('.sales-package [role=status]')).toContainText('hasta dos');
  await files.setInputFiles(attach('Alcance.pdf'));
  await form.locator('[value=draft]').click();
  await expect(form).not.toBeVisible();
  const saved=await page.evaluate(()=>SC_APP.data.emailMessages[0]);
  expect(saved).toMatchObject({status:'draft',quote_version:1,related_type:'proposal'});
  expect(saved.attachment_paths).toHaveLength(2);
  expect(saved.attachment_paths[0]).toContain('PRE-014-v1.pdf');
  expect(saved.attachment_paths[1]).toContain('Anexo-1-Alcance.pdf');
  await page.reload();
  await page.evaluate(()=>SC_APP.setView('communications'));
  await page.locator('#emailRows [data-sales]').first().click();
  await expect(book).not.toContainText('privado.pdf');
  await expect(book).toContainText('Borrador');
  const download=page.waitForEvent('download');
  await book.locator('[data-file-index="0"]').first().click();
  expect((await download).suggestedFilename()).toBe('PRE-014-v1.pdf');
});

test('antes del envío se puede corregir el destinatario y cancelar sin registrar el correo',async({page})=>{
  await start(page);
  await page.locator('#budgetRows [data-mail-kind=proposal]').first().click();
  const form=page.locator('#emailComposerForm'),dialog=page.locator('.sales-confirm');
  const before=await page.evaluate(()=>SC_APP.data.emailMessages.length);
  await form.locator('[name=to]').fill('original@example.invalid');
  await form.locator('[name=include_quote]').check();
  await form.locator('[value=send]').click();
  await expect(dialog).toContainText('original@example.invalid');
  await expect(dialog).toContainText('PRE-014-v1.pdf');
  await dialog.locator('[value=cancel]').click();
  expect(await page.evaluate(()=>SC_APP.data.emailMessages.length)).toBe(before);
  await form.locator('[name=to]').fill('confirmado@example.invalid');
  await form.locator('[value=send]').click();
  await expect(dialog).toContainText('confirmado@example.invalid');
  await dialog.locator('[value=send]').click();
  await expect(form).not.toBeVisible();
  expect(await page.evaluate(()=>SC_APP.data.emailMessages[0])).toMatchObject({status:'sent',to_addresses:['confirmado@example.invalid']});
});

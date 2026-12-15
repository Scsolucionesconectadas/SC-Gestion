import {test,expect} from '@playwright/test';
import {matches,duplicateIds} from '../assets/js/commercial.js';

async function demo(page){
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(url => url.pathname === '/assets/js/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.SC_CONFIG={};'}));
  await page.goto('/');
  await page.getByRole('button',{name:/Entrar a la demo/i}).click();
  await page.locator('#appShell').waitFor();
  expect(await page.evaluate(()=>window.SC_APP.mode)).toBe('demo');
  return errors;
}

test('las coincidencias ignoran contactos vacíos y fichas unificadas',()=>{
  const lead={id:'a',business_name:'Almacén Plaza',email:null,phone:null};
  const other={id:'b',business_name:'Bodega',email:null,phone:null};
  expect(matches(lead,[lead,other,{...lead,id:'c',merged_into_id:'a'}])).toEqual([]);
  const same={...other,business_name:'Almacen  Plaza'};
  expect(matches(lead,[same])[0].reasons).toEqual(['mismo nombre']);
  expect([...duplicateIds([lead,same])].sort()).toEqual(['a','b']);
});

test('Pipeline extenso, pronóstico ponderado por moneda y restauración de la lista',async({page})=>{
  const errors=await demo(page);
  await page.evaluate(async()=>{
    const app=window.SC_APP;
    app.data.prospects=Array.from({length:64},(_,i)=>({...app.data.prospects[0],id:'lead-'+i,
      business_name:'Mercado '+i,status:'Contactado',currency:i?'ARS':'USD',estimated_value:i?100:200,
      probability:i?50:null,next_followup:i?null:'2000-01-01',owner_id:i?null:app.currentUser.id}));
    app.saveDemo();
  });
  await page.click('[data-view=pipeline]');
  await page.check('#pipelineHideEmpty');
  await expect(page.locator('.lead-card')).toHaveCount(25);
  await page.click('[data-expand-stage]');
  await expect(page.locator('.lead-card')).toHaveCount(64);
  await expect(page.locator('.lead-card .deal-name').nth(25)).toBeFocused();
  const list=page.locator('#kanban .kanban-list').first();
  expect(await list.evaluate(el=>el.clientHeight<el.scrollHeight)).toBe(true);
  await page.click('[data-layout=forecast]');
  await expect(page.locator('.deal-forecast')).toHaveCount(2);
  await page.click('[data-quick=mine]');
  await expect(page.locator('.deal-forecast')).toHaveCount(1);
  await expect(page.locator('#pipelineInsights article').nth(1)).toContainText('50,00');
  await expect(page.locator('#pipelineResultCount')).toHaveText('1 de 64 oportunidades');
  await page.click('[data-layout=list]');
  await page.click('#pipelineSaveViewBtn');
  await page.fill('#pipelineViewForm [name=name]','Mi lista');
  await page.check('#pipelineViewForm [name=is_default]');
  await page.click('#pipelineViewForm button[type=submit]');
  await page.click('[data-layout=board]');
  await page.click('#pipelineClearFilters');
  await page.selectOption('#pipelineSavedViewSelect',{index:1});
  await expect(page.locator('.deal-line')).toHaveCount(1);
  await expect(page.locator('.deal-line')).toContainText('Mercado 0');
  await page.fill('#pipelineSearch','betancourt');
  await expect(page.locator('.deal-line')).toHaveCount(1);
  await page.fill('#pipelineSearch','sin resultados');
  await expect(page.locator('.deal-line')).toHaveCount(0);
  await expect(page.locator('#pipelineInsights article').first()).toContainText('Sin valores');
  expect(errors).toEqual([]);
});

test('mover por teclado, reprogramar y registrar el resultado en el mismo negocio',async({page})=>{
  const errors=await demo(page);
  await page.click('[data-view=pipeline]');
  const move=page.locator('.deal-move').first();
  const id=await move.getAttribute('data-move');
  await move.press('Enter');
  const stage=page.locator('#moveDealForm select');
  await expect(stage.locator('option[value="Cliente"]')).toHaveCount(0);
  await stage.selectOption({index:1});
  const selected=await stage.inputValue();
  await page.click('#moveDealForm [type=submit]');
  const lead=()=>page.evaluate(id=>window.SC_APP.data.prospects.find(p=>p.id===id),id);
  expect((await lead()).status).toBe(selected);
  await page.click('[data-view=followups]');
  await page.locator('[data-next="'+id+'"]').click();
  await page.fill('[name=next_date]','2032-05-02');
  await page.fill('[name=next_step]','Confirmar reunión');
  await page.locator('#actionForm .btn-primary').click();
  expect((await lead()).next_action).toBe('Confirmar reunión');
  await page.locator('[data-action=interaction][data-prospect="'+id+'"]').click();
  await page.fill('#actionForm [name=result]','Respondió');
  await page.check('#actionForm [name=finish]');
  await page.locator('#actionForm .btn-primary').click();
  await page.selectOption('#followDate','none');
  expect((await lead()).next_followup).toBeNull();
  await expect(page.locator('[data-next="'+id+'"]')).toHaveText('Agendar');
  await page.locator('[data-bucket=none] [data-open="'+id+'"]').click();
  await expect(page.locator('#detailBody')).toContainText('Confirmar reunión');
  expect(errors).toEqual([]);
});

test('compara propuestas y vincula solo un borrador al presupuesto seleccionado',async({page})=>{
  const errors=await demo(page);
  await page.evaluate(()=>{
    const app=window.SC_APP,q=app.data.proposals[0];
    Object.assign(q,{document_code:'PRE-PRUEBA',amount:100,currency:'ARS',version:1});
    app.data.proposals.push({...q,id:'q2',version:2,amount:120,proposal_type:'conceptual'});
    app.saveDemo();
  });
  await page.click('[data-view=budgets]');
  await page.fill('#budgetQuery','pre-prueba');
  await page.selectOption('#budgetFilter','latest');
  await expect(page.locator('#budgetRows tr')).toHaveCount(1);
  await page.locator('#budgetRows [data-compare]').click();
  await expect(page.locator('.deal-comparison article')).toHaveCount(2);
  await expect(page.locator('.deal-comparison')).toContainText('frente a v1');
  await page.keyboard.press('Escape');
  await page.locator('#budgetRows [data-mail-kind=proposal]').click();
  await page.fill('#emailComposerForm [name=to]','piloto@example.invalid');
  await expect(page.locator('#emailComposerForm [name=subject]')).toHaveValue(/PRE-PRUEBA · v2/);
  await page.click('#emailComposerForm [value=draft]');
  await page.click('[data-view=communications]');
  await page.selectOption('#emailState','draft');
  await page.fill('#emailQuery','pre-prueba');
  await expect(page.locator('#emailRows')).toContainText('PRE-PRUEBA · v2');
  expect(await page.evaluate(()=>window.SC_APP.data.emailMessages[0])).toMatchObject({status:'draft',related_type:'proposal',related_id:'q2'});
  expect(errors).toEqual([]);
});

test('en celular se ve el filtro aplicado y se conserva el motivo de cierre al fallar',async({page})=>{
  const errors=await demo(page);
  await page.setViewportSize({width:320,height:810});
  await page.evaluate(()=>window.SC_APP.setView('pipeline'));
  await page.check('#pipelineHideEmpty');
  await expect(page.locator('#kanban .lead-card').first()).toBeInViewport();
  await expect(page.locator('#pipelineOwnerFilter')).toBeHidden();
  await page.click('#morePipeline');
  await page.selectOption('#pipelineSectorFilter',{index:1});
  await page.click('#morePipeline');
  await expect(page.locator('#pipelineSectorFilter')).toBeVisible();
  await page.click('#pipelineClearFilters');
  const move=page.locator('.deal-move').first();
  const id=await move.getAttribute('data-move');
  await move.click();
  await page.selectOption('#moveDealForm select','No interesado');
  await page.click('#moveDealForm [type=submit]');
  const reason=page.locator('#actionForm [name=reason]');
  await reason.fill('Proyecto postergado');
  // A concurrent conversion makes this opportunity unavailable while the editor is open.
  const previous=await page.evaluate(id=>{
    const row=window.SC_APP.data.prospects.find(p=>p.id===id);
    const status=row.status;
    row.status='Cliente';
    return status;
  },id);
  await page.click('#actionForm [type=submit]');
  await expect(reason).toBeFocused();
  await expect(reason).toHaveValue('Proyecto postergado');
  await page.evaluate(({id,previous})=>{
    window.SC_APP.data.prospects.find(p=>p.id===id).status=previous;
  },{id,previous});
  await page.click('#actionForm [type=submit]');
  await expect(reason).toBeHidden();
  expect(await page.evaluate(id=>window.SC_APP.data.prospects.find(p=>p.id===id),id))
    .toMatchObject({status:'No interesado',lost_reason:'Proyecto postergado'});
  expect(errors).toEqual([]);
});

test('las seis vistas comerciales se adaptan a 320, 390, 768 y 1440 px',async({page})=>{
  const errors=await demo(page);
  for(const view of ['pipeline','prospects','clients','followups','budgets','communications']){
    await page.evaluate(view=>window.SC_APP.setView(view),view);
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:740});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      expect(overflow,view+' '+width).toBeLessThanOrEqual(1);
    }
  }
  expect(errors).toEqual([]);
});

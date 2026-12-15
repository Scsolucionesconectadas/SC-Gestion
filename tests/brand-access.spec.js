import {test,expect} from '@playwright/test';

test('el porcentaje de cierres excluye interesados sin ganar y abre las fichas de origen',async({page})=>{
  await page.goto('/?sandbox=services&view=reports');
  await page.locator('#reportKpis').waitFor();
  await page.evaluate(async()=>{
    const list=SC_APP.data.prospects;
    list.push({...list[0],id:'new',status:'Interesado',business_name:'Cliente pendiente'});
    await SC_APP.reload();
  });
  await expect(page.locator('#sectorReportRows tr td').last()).toHaveText('50%');
  await page.locator('[data-source-index="2"]').click();
  const panel=page.locator('#reportSource');
  await expect(panel.locator('[data-sales]')).toHaveCount(1);
  await expect(panel).not.toContainText('Cliente pendiente');
  await page.locator('[data-source-index="1"]').click();
  await expect(panel.locator('[data-sales]')).toHaveCount(2);
  await page.locator('[data-source-index="3"]').click();
  await expect(panel).toContainText('Sin resultados');
  await panel.locator('[data-close-source]').click();
  await expect(page.locator('[data-source-index="3"]')).toBeFocused();
});
import {pdfLogo} from '../assets/js/brand.js';

test('la marca del portal es optativa y cada empresa conserva sus propios canales',async({page})=>{
  const settings=id=>'/?sandbox='+id+'&view=settings&tab=company';
  await page.goto(settings('wine'));
  const form=page.locator('#companySettingsForm');
  await expect(form.locator('[name=brandPortal]')).not.toBeChecked();
  await form.locator('[name=brandPortal]').check();
  await form.locator('[name=brandPdf]').uncheck();
  for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:730});
    expect(await form.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth))).toBeLessThanOrEqual(1);
  }
  await form.locator('[type=submit]').click();
  await page.reload();
  await expect(form.locator('[name=brandPortal]')).toBeChecked();
  await expect(form.locator('[name=brandPdf]')).not.toBeChecked();
  expect(await pdfLogo({settings:{appearance:{pdf:false}},slug:'soluciones-conectadas'})).toBeNull();
  await page.goto(settings('practice'));
  await expect(form.locator('[name=brandPortal]')).not.toBeChecked();
  await expect(form.locator('[name=brandPdf]')).toBeChecked();
});

for(const state of ['excluded','authorized']){
  test('Agentes desde URL directa · '+state,async({page})=>{
    await page.route(url => url.pathname === '/assets/js/config.js',r=>r.fulfill({contentType:'application/javascript',
      body:"window.SC_CONFIG={SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'mock'}"}));
    await page.route('**/supabase-js@*/+esm',r=>r.fulfill({contentType:'application/javascript',body:`
      export function createClient(){
        const org={id:'one',name:'Estudio de diseño y proyectos regionales',brand_color:'#135988',status:'active'};
        const data={memberships:[{organization_id:org.id,active:true,organizations:org}],profiles:{active:true},
          industry_profiles:{excluded_modules:${state==='excluded'?"['agents']":"[]"}},
          agent_definitions:[{id:'1',slug:'quote',name:'Presupuestos'}],prospects:[{id:'sample',business_name:'Óptica'}]};
        window.queries=[];
        return {auth:{getSession:async()=>({data:{session:{user:{id:'person'}}}}),
          mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:'aal1'}})}},
          from(table){
            window.queries.push(table);
            return new Proxy({}, {get(t,k,p){return k==='then'?resolve=>resolve({data:data[table]}):()=>p}});
          },
          rpc:async(name,payload)=>({data:payload.requested_permission!=='agents.manage'})};
      }`}));
    await page.goto('/agents.html');
    if(state==='excluded'){
      await expect(page.locator('#agentUserLabel')).toHaveText('Acceso restringido');
      expect(await page.evaluate(()=>window.queries)).not.toContain('prospects');
      expect(await page.evaluate(()=>window.queries)).not.toContain('agent_definitions');
      await expect(page.locator('#prospectingForm')).toHaveAttribute('inert','');
    }else{
      await expect(page.locator('#agentPageTitle')).toHaveText('Presupuestos');
      const list=page.locator('#quoteForm .choice-list').first();
      await list.locator('summary').click();
      await list.locator('input').fill('optica');
      await page.keyboard.press('Enter');
      await expect(page.locator('#quoteProspect')).toHaveValue('sample');
      for(const width of [320,390,820,1366]){
        await page.setViewportSize({width,height:670});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
      }
    }
  });
}

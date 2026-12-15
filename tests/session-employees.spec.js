import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';

async function mockSession(page,state='active'){
  await page.addInitScript(()=>{
    window.framesSeen=[];
    function track(){
      const shown=id=>document.getElementById(id)?.getClientRects().length;
      if(shown('authShell'))window.framesSeen.push('login');
      if(shown('dashboardView'))window.framesSeen.push('home');
      requestAnimationFrame(track);
    }
    requestAnimationFrame(track);
  });
  await page.route(url => url.pathname === '/assets/js/config.js',r=>r.fulfill({contentType:'application/javascript',
    body:"window.SC_CONFIG={SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'mock'}"}));
  await page.route('**/supabase-js@*/+esm',r=>r.fulfill({contentType:'application/javascript',body:`
    export function createClient(){
      const state=${JSON.stringify(state)};
      const user={id:'user1',active:true,full_name:'Prueba Test'};
      const organizations={id:'company1',name:'Empresa ficticia',status:'active',slug:'soluciones-conectadas',default_currency:'ARS',settings:{}};
      const member={organization_id:'company1',user_id:'user1',active:true,role:state==='reader'?'viewer':'owner',organizations};
      const tables={profiles:[user],memberships:[member],industry_profiles:[{organization_id:'company1',sectors:[],modules:[],included:[],revision:0}]};
      if(state==='personal')tables.navigation_preferences=[{organization_id:'company1',user_id:'user1',home_view:'employees',favorites:['employees','platform'],revision:2}];
      if(location.search.includes('view=clients'))tables.clients=[{organization_id:'company1',id:'fixture',business_name:'Cuenta piloto',email:'pilot@example.invalid',status:'active',updated_at:'2026-12-10'}];
      return {
        auth:{onAuthStateChange(){},getSession:async()=>{
          if(state==='active'&&location.search.includes('view=settings')){
            await new Promise(resolve=>{window.finishSessionCheck=resolve});
          }else await new Promise(resolve=>setTimeout(resolve,160));
          if(state==='error')throw Error('network');
          return {data:{session:state==='none'?null:{user}}}
        },mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:state==='mfa'?'aal2':'aal1'}}),
        listFactors:async()=>({data:{totp:[{id:'mock',status:'verified'}]}})}},
        from(table){
          let single=false;
          return new Proxy({}, {get(target,prop,proxy){
            if(prop==='then')return resolve=>resolve({data:single?tables[table]?.[0]:tables[table]||[]});
            return ()=>{if(['single','maybeSingle'].includes(prop))single=true;return proxy}
          }});
        },
        rpc:async(name,payload)=>{
          if(state!=='active')return {data:[]};
          if(name.startsWith('sc_saas_')&&window.saasMock)return window.saasMock(name,payload);
          if(name==='team_invitation'){
            const employee={id:'pilot',name:'Flor Piloto',username:'fpiloto',role:'commercial'};
            if(payload.op==='list')return {data:{employees:[employee],invites:window.invitations||[]}};
            if(payload.op==='revoke'){window.invitations=[];return {data:{revoked:true}}}
            if(payload.op==='create'){
              const expires=new Date(Date.now()+86400000).toISOString();
              window.received=payload;
              window.invitations=[{...employee,id:'link',employee:'pilot',expires}];
              return {data:{token:'a'.repeat(64),expires}};
            }
          }
          if(name==='sc_accounts')return {data:[
            {...organizations,internal:true,modules:[],users:1,plan:'pilot'},
            {id:'client',name:'Tienda Sur',status:'active',paused_modules:['projects'],excluded_modules:[],users:2,seats:2,modules:['stock'],plan:'retail',revision:1,subscription_revision:2}
          ]};
          if(name==='sc_account_history'&&payload.target==='client')return {data:[{at:'2026-11-02T12:00:00Z',action:'plan',before:'pilot',after:'retail',actor:'<b>SC</b>'}]};
          (window.writes??=[]).push({name,payload});
          if(name==='manage_client_portal'&&payload.operation==='grant')
            return {data:{active:true,id:'grant',expires_at:'2027-01-01',sections:payload.features}};
          return {data:null};
        },
        functions:{invoke:async(name,{body})=>{
          (window.invocations??=[]).push([name,body.action]);
          return {data:{configured:true}};
        }},
        channel:()=>({on(){return this},subscribe(){}}),removeChannel(){}
      }
    }
    `}));
}
test('una preferencia remota abre Empleados sin habilitar SC Admin y respeta Inicio explícito',async({page})=>{
  await mockSession(page,'personal');
  await page.goto('/');
  await expect(page.locator('#employeesView')).toBeVisible();
  await page.click('#appOpen');
  await expect(page.locator('#appHome')).toHaveValue('employees');
  await page.click('[data-start=pins]');
  await expect(page.locator('#appGrid [data-launch]')).toHaveCount(1);
  await expect(page.locator('#appGrid [data-launch=employees]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('.nav [data-view=dashboard]');
  await page.reload();
  await expect(page.locator('#dashboardView')).toBeVisible();
});

async function simulation(page){
  await mockSession(page);
  await page.addInitScript(()=>{
    window.operations=[];
    let revision=0,terms,day;
    window.saasMock=(name,payload)=>{
      if(name==='sc_saas_summary'){
        if(window.failSummary)return {error:{code:'42501'}};
        return {data:terms?[{account:'client',revision,terms,day,latest:day,collected:0,cost:0}]:[]};
      }
      if(name==='sc_saas_history')return {data:[{revision,day,snapshot:terms,action:'trial',details:{input:{days:14}}}]};
      window.operations.push(payload);
      if(window.stale)return {error:{code:'40001'}};
      if(window.loseOnce){window.loseOnce=false;throw Error('network')}
      day=payload.on_day;
      revision++;
      terms={...payload.params,state:'trial',due:'2027-02-15'};
      return {data:revision};
    };
  });
  await page.goto('/?view=platform');
  await page.locator('[data-mode-sc=simulation]').click();
  return page.locator('[data-saas]');
}

test('SC Admin ensaya sin alterar cupos, controla el importe y reintenta sin duplicar',async({page})=>{
  const lab=await simulation(page);
  await lab.locator('[data-day]').fill('2027-02-01');
  await lab.locator('[data-op=trial]').click();
  await expect(lab.locator('[name=plan][value=base]')).toBeDisabled();
  await expect(lab.locator('[name=plan][value=retail]')).toBeChecked();
  await lab.locator('[name=seats]').fill('1');
  await lab.locator('[name=fee]').fill('290.50');
  await lab.locator('form [type=submit]').click();
  expect(await page.evaluate(()=>window.operations)).toHaveLength(0);
  await lab.locator('[name=seats]').fill('3');
  await lab.locator('.choice-list summary').click();
  await lab.locator('.choice-list input').fill('usd');
  await page.keyboard.press('Enter');
  await page.evaluate(()=>window.loseOnce=true);
  await lab.locator('form [type=submit]').click();
  await expect(lab.getByRole('status').first()).toContainText('Reintentá');
  await lab.locator('form [type=submit]').click();
  await expect(lab.locator('.lab-terms')).toContainText('290,50 USD');
  const attempts=await page.evaluate(()=>window.operations);
  expect(attempts[1]).toEqual(attempts[0]);
  expect(attempts[0]).toMatchObject({operation:'trial',target:'client',params:{currency:'USD',seats:3,fee:290.5,plan:'retail'}});
  await lab.locator('[data-jump]').click();
  await expect(lab.locator('[data-detail]')).toContainText('Prueba vencida');
  await lab.locator('[data-op=activate]').click();
  await lab.locator('form [type=submit]').click();
  expect(await page.evaluate(()=>window.operations)).toHaveLength(2);
  await lab.locator('[name=confirm]').check();
  await page.evaluate(()=>window.stale=true);
  await lab.locator('form [type=submit]').click();
  await expect(lab.locator('[data-form]')).toContainText('Otro cambio');
  expect(await page.evaluate(()=>window.operations.at(-1))).toMatchObject({operation:'activate',expected_revision:1,params:{currency:'USD',fee:290.5,confirm:true}});
  await page.locator('[data-mode-sc=accounts]').click();
  await expect(page.locator('.sc-platform')).toBeVisible();
  expect(await page.evaluate(()=>window.writes||[])).toHaveLength(0);
});

test('SC Admin separa los errores del ensayo y permite buscar y revisar planes en móvil',async({page})=>{
  const lab=await simulation(page);
  await page.evaluate(()=>window.failSummary=true);
  await lab.locator('[data-sync]').click();
  await expect(lab).toContainText('No se pudo abrir');
  await expect(lab.locator('[data-op]')).toHaveCount(0);
  await page.evaluate(()=>window.failSummary=false);
  await lab.locator('[data-sync]').click();
  await lab.locator('[data-lookup]').fill('zzz');
  await expect(lab.locator('[data-no-results]')).toBeVisible();
  await expect(lab.locator('[data-detail]')).toBeHidden();
  await lab.locator('[data-lookup]').fill('tiénda');
  await expect(lab.locator('[data-company]')).toBeVisible();
  await lab.locator('[data-todo]').check();
  await expect(lab.locator('[data-detail]')).toBeHidden();
  await lab.locator('[data-todo]').uncheck();
  await lab.locator('[data-op=trial]').click();
  for(const width of [1440,1024,768,390,320]){
    await page.setViewportSize({width,height:780});
    expect(await lab.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await lab.locator('[data-dismiss]').click();
  await expect(lab.locator('[data-op=trial]')).toBeFocused();
});

test('Equipo prepara, descarta y vincula sin enviar credenciales',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await mockSession(page);
  await page.goto('/?view=team');
  const pending=page.locator('#teamPending'),dlg=page.locator('#teamAccess');
  await expect(pending).toContainText('Flor Piloto');
  await pending.locator('[data-prepare]').click();
  await expect(dlg.locator('[name=username]')).toHaveValue('fpiloto');
  await expect(dlg.locator('[name=role]')).toBeDisabled();
  await expect(dlg.locator('[name=role]')).toHaveValue('commercial');
  await expect(dlg.locator('[type=password]')).toHaveCount(0);
  await expect(dlg.locator('[name=email]')).toBeFocused();
  for(const width of [320,390,820,1366]){
    await page.setViewportSize({width,height:740});
    expect(await dlg.evaluate(el=>Math.max(el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth))).toBeLessThanOrEqual(1);
  }
  await dlg.locator('[name=email]').fill('empleado@example.org');
  await dlg.locator('[type=submit]').click();
  await expect(dlg.locator('[readonly]')).toHaveValue(/activar[.]html#[a-f0-9]{64}$/);
  expect(await page.evaluate(()=>window.received)).toMatchObject({org:'company1',op:'create',details:{employee:'pilot',role:'commercial',username:'fpiloto'}});
  await page.keyboard.press('Escape');
  await expect(dlg.locator('input')).toHaveCount(0);
  page.once('dialog',d=>d.accept());
  await pending.locator('[data-revoke]').click();
  await expect(pending.locator('[data-prepare]')).toBeVisible();
  await page.click('#addMemberBtn');
  await dlg.locator('[data-mode=link]').click();
  await dlg.locator('[name=username]').fill('existe');
  await dlg.locator('[name=active]').uncheck();
  await dlg.locator('[type=submit]').click();
  await expect(dlg).not.toBeVisible();
  expect(await page.evaluate(()=>window.writes.at(-1))).toMatchObject({name:'upsert_organization_member',payload:{new_active:false}});
  expect(errors).toEqual([]);
});

test('al recargar conserva el módulo y la pestaña sin mostrar el ingreso ni Inicio',async({page})=>{
  await mockSession(page);
  await page.goto('/');
  await expect(page.locator('#dashboardView')).toBeVisible();
  await page.locator('[data-view=settings]').click();
  await page.locator('[data-settings-tab=notifications]').click();
  await expect(page).toHaveURL(/view=settings&tab=notifications/);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#sessionBoot')).toBeVisible();
  await page.waitForFunction(()=>Boolean(window.finishSessionCheck));
  await page.evaluate(()=>window.finishSessionCheck());
  await expect(page.locator('#settingsView')).toBeVisible();
  await expect(page.locator('[data-settings-tab=notifications]')).toHaveAttribute('aria-selected','true');
  expect(await page.evaluate(()=>window.framesSeen)).toEqual([]);
  await page.locator('[data-view=platform]').click();
  await expect(page.locator('#platformView')).toContainText('Uso interno');
  await page.locator('[data-new-company]').click();
  const form=page.locator('#newOrganizationForm');
  await form.locator('[name=name]').fill('Estética Norte');
  await expect(form.locator('[name=slug]')).toHaveValue('estetica-norte');
  await form.locator('[name=activity]').selectOption('wine');
  await expect(form.locator('[data-setup]')).toContainText('Módulos iniciales');
});
test('Resend dirige al proyecto conectado y solo comprueba variables',async({page})=>{
  await mockSession(page);
  await page.goto('/');
  await page.locator('[data-view=settings]').click();
  await page.locator('[data-settings-tab=integrations]').click();
  await page.locator('[data-configure-integration=email]').click();
  const modal=page.locator('#actionModal');
  await expect(modal).toContainText('Variables obligatorias presentes');
  await expect(modal.getByText('Abrir secretos')).toHaveAttribute('href','https://supabase.com/dashboard/project/abcdefghijklmnopqrst/functions/secrets');
  await expect(modal).toContainText('La comprobación no envía correos');
  expect(await page.evaluate(()=>window.invocations)).toEqual([['communications','connection_status']]);
});
test('el nombre y el rol de propietario no otorgan SC Admin sin designación',async({page})=>{
  await mockSession(page,'ordinary');
  await page.goto('/?view=platform');
  await expect(page.locator('#dashboardView')).toBeVisible();
  await expect(page.locator('[data-view=platform]')).toBeHidden();
  await page.locator('[data-view=settings]').click();
  await expect(page.locator('#newOrganizationBtn')).toBeHidden();
  await page.evaluate(()=>document.getElementById('newOrganizationBtn').click());
  await expect(page.locator('#newOrganizationForm')).toHaveCount(0);
});
test('SC solo limita módulos ya pausados por la empresa',async({page})=>{
  await mockSession(page);
  await page.goto('/?view=platform');
  await page.locator('.sc-entitlements summary').click();
  const form=page.locator('[data-limits-for]');
  await expect(form.locator('[value=tasks]')).toBeDisabled();
  await form.locator('[value=projects]').uncheck();
  page.once('dialog',d=>d.accept());
  await form.getByRole('button').click();
  expect(await page.evaluate(()=>window.writes)).toEqual([{name:'sc_set_module_limits',
    payload:{target:'client',excluded:['projects'],expected_revision:1}}]);
});

test('el operador administra el cupo desde SC y confirma suspensiones',async({page})=>{
  await mockSession(page);
  await page.goto('/?view=platform');
  await page.locator('.sc-subscription summary').click();
  const form=page.locator('[data-subscription]');
  await form.locator('[name=seats]').fill('3');
  await form.locator('[name=state]').selectOption('suspended');
  page.once('dialog',d=>d.dismiss());
  await form.getByRole('button').click();
  expect(await page.evaluate(()=>window.writes)).toBeUndefined();
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  page.once('dialog',d=>d.accept());
  await form.getByRole('button').click();
  expect(await page.evaluate(()=>window.writes)).toEqual([{name:'sc_change_subscription',
    payload:{target:'client',seat_limit:3,next_review:null,new_status:'suspended',expected_revision:2}}]);
  await expect(page.locator('#organizationSelect')).toHaveValue('company1');
});
test('SC Admin filtra por cupo y plan y permite auditar la empresa seleccionada',async({page})=>{
  await mockSession(page);
  await page.goto('/?view=platform');
  const panel=page.locator('#platformView'),filters=panel.locator('[data-account-filters]');
  await filters.locator('[name=state]').selectOption('full');
  await expect(panel.locator('.sc-account:visible')).toHaveCount(1);
  await filters.locator('[name=search]').fill('tiénda');
  await filters.locator('[name=plan]').selectOption('base');
  await expect(panel.locator('[data-count]')).toContainText('Sin coincidencias');
  await filters.locator('[name=plan]').selectOption('retail');
  const history=panel.locator('.sc-account:visible [data-history]');
  await history.locator('summary').click();
  await expect(history.locator('li')).toContainText('Piloto → Comercio · <b>SC</b>');
  await expect(history.locator('li b')).toHaveCount(0);
  await filters.getByRole('button').click();
  await expect(panel.locator('.sc-account:visible')).toHaveCount(2);
});
test('el propietario comparte solo las secciones elegidas de Cliente 360 y revoca el acceso',async({page})=>{
  await mockSession(page);
  await page.goto('/?view=clients');
  await page.locator('[data-client-open="fixture"]:visible').first().click();
  const panel=page.locator('.portal-access');
  await panel.getByText('Portal del cliente',{exact:true}).click();
  await expect(panel.locator('[data-state]')).toContainText('Sin acceso');
  await panel.getByRole('button',{name:'Habilitar cuenta existente'}).click();
  await expect(panel.locator('[data-state]')).toContainText('Elegí al menos una sección');
  await panel.getByLabel('Proyectos').check();
  await panel.getByLabel('Vigencia').selectOption('30');
  page.once('dialog',d=>d.accept());
  await panel.getByRole('button',{name:'Habilitar cuenta existente'}).click();
  await expect(panel.locator('[data-state]')).toContainText('Habilitado hasta');
  page.once('dialog',d=>d.accept());
  await panel.locator('[data-revoke]').click();
  await expect(panel.locator('[data-state]')).toContainText('revocado');
  expect(await page.evaluate(()=>window.writes.filter(w=>w.name==='manage_client_portal').map(w=>w.payload))).toEqual([
    {team:'company1',customer:'fixture',operation:'status',expected:null},
    {team:'company1',customer:'fixture',operation:'grant',expected:null,features:['projects'],recipient:'pilot@example.invalid',days:30},
    {team:'company1',customer:'fixture',operation:'revoke',expected:'grant'}
  ]);
});
test('el lector sin permiso de compras no puede entrar por URL',async({page})=>{
  await mockSession(page,'reader');
  await page.goto('/?view=purchases');
  await expect(page.locator('#dashboardView')).toBeVisible();
  await expect(page.locator('[data-view=purchases]')).toBeHidden();
  await expect(page.locator('#purchasesView')).toBeEmpty();
});
test('propietario conserva la vista de empleados vacía al recargar',async({page})=>{
  await mockSession(page);
  await page.goto('/?view=employees');
  const view=page.locator('#employeesView');
  await expect(view).toContainText('Todavía no hay empleados');
  await view.locator('[data-create]').click();
  await view.getByRole('button',{name:'Cancelar'}).click();
  await page.reload();
  await expect(view).toContainText('Todavía no hay empleados');
  expect(await page.evaluate(()=>window.framesSeen)).toEqual([]);
});
test('sin permisos las URL de Clientes, Equipo e Integraciones no habilitan el módulo',async({page})=>{
  await mockSession(page,'reader');
  for(const view of ['clients','team','settings']){
    await page.goto('/?view='+view+'&tab=integrations');
    await expect(page.locator('#dashboardView')).toBeVisible();
    await expect(page.locator('.nav [data-view='+view+']')).toBeHidden();
    await expect(page.locator('#'+view+'View')).toBeHidden();
    await expect(page.locator('#teamGrid')).toBeEmpty();
  }
});

test('un respaldo sin acceso a directorios excluye clientes y datos de integrantes',async({page})=>{
  await mockSession(page,'reader');
  await page.goto('/?view=clients');
  await expect(page.locator('#dashboardView')).toBeVisible();
  const file=page.waitForEvent('download');
  await page.locator('#exportBtn').click();
  const copy=JSON.parse(await readFile(await (await file).path(),'utf8'));
  for(const key of ['memberships','profiles','clients'])expect(copy).not.toHaveProperty(key);
});

for(const state of ['none','mfa','reader','error']){
  test('apertura de Empleados con sesión '+state,async({page})=>{
    await mockSession(page,state);
    await page.goto('/?view=employees');
    await expect(page.locator(({none:'#loginForm',mfa:'#mfaChallengePanel',reader:'#dashboardView',error:'#sessionBoot span'})[state])).toBeVisible();
    if(state==='error')await expect(page.locator('#sessionBoot')).toContainText('conexión');
    if(state!=='none')await expect(page.locator('#loginForm')).toBeHidden();
    if(state!=='reader')await expect(page.locator('#appShell')).toBeHidden();
    await expect(page.locator('[data-view=employees]')).toBeHidden();
    await expect(page.locator('#employeesView')).toBeHidden();
  });
}

test('la ficha actualiza el organigrama, rechaza ciclos y queda en su empresa',async({page})=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?sandbox=wine&view=employees');
  const root=page.locator('#employeesView'),detail=root.locator('.staff-detail'),dialog=root.locator('dialog');
  await expect(root.locator('[data-person]')).toHaveCount(4);
  expect(await page.evaluate(()=>window.SC_APP.supabase)).toBeNull();
  await expect(detail).toContainText('2 directos · 1 indirecto');
  await expect(detail.locator('[data-archive]')).toHaveCount(0);
  await detail.locator('[data-edit]').click();
  await expect(dialog.locator('[name=manager_id] option')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await detail.locator('[data-report]').click();
  await dialog.locator('[name=full_name]').fill('Paula Ramos');
  await dialog.locator('[name=job_title]').fill('Analista');
  await dialog.locator('[name=job_description]').fill('Coordina <b>clientes</b>');
  await dialog.locator('[type=submit]').click();
  await expect(detail).toContainText('Coordina <b>clientes</b>');
  await expect(detail).toContainText('Eva Lagos');
  await detail.locator('[data-edit]').click();
  await dialog.locator('[name=manager_id]').selectOption('emp-1');
  await dialog.locator('[type=submit]').click();
  await expect(detail).toContainText('Pablo Díaz');
  await page.reload();
  await expect(detail).toContainText('2 directos · 2 indirectos');
  await root.locator('[data-toggle="emp-1"]').click();
  await expect(root.locator('[data-person]')).toHaveCount(3);
  await root.locator('[type=search]').fill('analista');
  await expect(root.locator('[data-person]')).toHaveCount(1);
  page.once('dialog',d=>d.accept());
  await detail.locator('[data-archive]').click();
  await expect(detail).toContainText('Reactivar');
  await detail.locator('[data-archive]').click();
  await expect(detail).toContainText('Sin responsable directo');
  for(const width of [1440,960,768,390,320]){
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.goto('/?sandbox=beauty&view=employees');
  await expect(root.locator('[data-person]')).toHaveCount(4);
  await expect(root).not.toContainText('Paula Ramos');
  await page.goto('/?sandbox=practice');
  await expect(page.locator('#operationsView')).toBeVisible();
  await expect(page.locator('#trialBanner')).toBeVisible();
  expect(errors).toEqual([]);
});

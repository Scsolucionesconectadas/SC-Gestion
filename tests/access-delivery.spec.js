import {test,expect} from '@playwright/test';
import {deliver} from '../supabase/functions/send-access/deliver.js';
import {activate} from '../supabase/functions/activate-team/activate.js';

const origin='https://erp.scsolucionesconectadas.com.ar';
const email='tester@example.invalid';
const access=crypto.randomUUID(),org=crypto.randomUUID(),customer=crypto.randomUUID();
const portal={org,customer,access,scope:'portal'};
const request=body=>new Request(origin,{method:'POST',headers:{origin,'content-type':'application/json',
  authorization:'Bearer fixture'},body:JSON.stringify(body)});

test('correo de invitación con destino y prueba fijados por el servidor',async()=>{
  const pending=[],sent=[];
  const env={
    key:'fixture',from:'fixture@example.invalid',
    user:{auth:{getUser:async()=>({data:{user:{id:'owner'}}})},
      rpc:async()=>({data:{pending:true,id:access}})},
    admin:{rpc:async(name,params)=>{pending.push({name,...params});return {data:email}}},
    send:async(url,options)=>{sent.push(JSON.parse(options.body));return Response.json({id:'mock'})}
  };
  expect((await deliver(request(portal),{...env,key:null})).status).toBe(503);
  expect((await deliver(request({...portal,access:crypto.randomUUID()}),env)).status).toBe(403);
  expect((await deliver(request({...portal,scope:'team'}),env)).status).toBe(400);
  expect((await deliver(request(portal),{...env,user:{auth:{getUser:async()=>({error:true})}}})).status).toBe(401);
  expect(pending).toHaveLength(0);
  const token='e'.repeat(64);
  const response=await deliver(request({...portal,token,to:'ignored@example.invalid'}),env);
  expect(await response.json()).toEqual({code:'QUEUED'});
  expect(sent[0].to).toEqual([email]);
  expect(sent[0].text).not.toContain(token);
  expect(pending[0]).toMatchObject({name:'reserve_access_delivery',actor:'owner',target:access,org});
  const secret=sent[0].text.match(/#portal-([0-9a-f]{64})/)[1];
  expect(pending[0].proof).not.toBe(secret);
  let account;
  const admin={rpc:async(name,args)=>({data:name==='resolve_portal_invite'&&args.proof===pending[0].proof?email:null}),
    auth:{admin:{createUser:async values=>{account=values;return {error:null}}}}};
  const result=await activate(request({token:secret,email,password:crypto.randomUUID(),scope:'portal'}),admin);
  expect(result.status).toBe(201);
  expect(account.email).toBe(email);
  expect(account.user_metadata.sc_apply_portal).toBe(true);
  expect(account.app_metadata).toEqual({sc_portal_digest:pending[0].proof});
  expect((await deliver(request({scope:'team',org,token}),env)).status).toBe(200);
  expect(sent[1].text).toContain('activar.html#'+token);
  expect(pending[1].target).toBeNull();
  const failed=await deliver(request(portal),{...env,send:async()=>new Response('private error',{status:500})});
  expect(await failed.json()).toEqual({code:'DELIVERY'});
});

test('un cliente activa su portal con enlace de un solo uso',async({page})=>{
  let scope;
  await page.route('**/functions/v1/activate-team',async route=>{
    scope=route.request().postDataJSON().scope;
    await route.fulfill({status:201,json:{code:'ACTIVATED'},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/activar.html#portal-'+'f'.repeat(64));
  await expect(page.locator('h1')).toContainText('portal');
  expect(new URL(page.url()).hash).toBe('');
  await page.locator('[type=email]').fill(email);
  const password=crypto.randomUUID();
  for(const field of await page.locator('[type=password]').all())await field.fill(password);
  await page.locator('button').click();
  await expect(page.locator('[role=status]')).toContainText('Ingresá al portal');
  await expect(page.locator('main a')).toHaveAttribute('href','./portal.html');
  expect(scope).toBe('portal');
});

test('propietario puede invitar, consultar el historial y revocar desde Clientes',async({page})=>{
  await page.goto('/?sandbox=wine&view=employees');
  await page.locator('[data-absences]').waitFor();
  await page.evaluate(async({org,customer,access,email})=>{
    const {mountPortalAccess}=await import('/assets/js/portal-access.js');
    const panel=document.createElement('aside');
    document.body.replaceChildren(panel);
    const active={id:access,sections:['projects'],pending:true,invited_until:new Date(Date.now()+86400000).toISOString()};
    const app={mode:'supabase',currentMembership:{role:'owner'},activeOrganization:{id:org},currentUser:{id:'owner'},
      format:window.SC_APP.format,data:{industry:{paused_modules:['billing']}},
      supabase:{rpc:async(name,{operation})=>{
        if(operation==='history')return {data:[{...active,granted_at:new Date().toISOString(),author:'<em>Empresa</em>'}]};
        if(operation==='grant')return {error:{message:'recipient_unavailable'}};
        return {data:operation==='invite'?active:null};
      },functions:{invoke:async(name,{body})=>{window.sent=body;return {data:{code:'QUEUED'}}}}}};
    mountPortalAccess(app,{id:customer,email,status:'active',business_name:'Cliente'},panel);
  },{org,customer,access,email});
  page.on('dialog',d=>d.accept());
  await page.getByText('Portal del cliente',{exact:true}).click();
  await expect(page.locator('[value=billing]')).toBeDisabled();
  await page.locator('[value=projects]').check();
  await page.locator('[name=grant]').click();
  await expect(page.locator('[data-state]')).toContainText('Invitar cliente nuevo');
  await page.locator('[name=invite]').click();
  await expect(page.locator('[data-state]')).toContainText('aceptó');
  expect(await page.evaluate(()=>window.sent)).toEqual(portal);
  await page.getByText('Historial de accesos').click();
  await expect(page.locator('[data-history]')).toContainText('<em>Empresa</em>');
  await page.locator('[data-revoke]').click();
  await expect(page.locator('[data-state]')).toContainText('revocado');
});

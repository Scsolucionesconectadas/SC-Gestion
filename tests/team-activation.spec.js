import {test,expect} from '@playwright/test';
import {activate} from '../supabase/functions/activate-team/activate.js';

test('el servicio valida el origen, la invitación y el correo antes del alta',async()=>{
  const origin='https://erp.scsolucionesconectadas.com.ar',token='d'.repeat(64);
  const password=crypto.randomUUID(),email='test@example.org';
  let calls=0;
  const admin={rpc:async(name,{proof,contact_email})=>{
    expect(name).toBe('resolve_staff_invite');expect(proof).toHaveLength(64);expect(proof).not.toBe(token);
    return {data:contact_email===email?'piloto':null};
  },auth:{admin:{createUser:async data=>{
    calls++;
    expect(data.user_metadata).toEqual({username:'piloto',sc_apply_invite:true});
    expect(data.app_metadata.sc_invite_digest).not.toBe(token);
    expect(data.email).toBe('piloto@crm.sc.local');
    return {error:null};
  }}}};
  const send=(body,from=origin)=>activate(new Request(origin,{method:'POST',headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)}),admin);
  expect((await send({token,email,password},'https://example.org')).status).toBe(403);
  expect((await send({token,email,password:''})).status).toBe(400);
  expect((await send({token:'',email,password})).status).toBe(400);
  expect((await send({token,email:'wrong@example.org',password})).status).toBe(400);
  expect(calls).toBe(0);
  expect(await (await send({token,email,password,role:'owner'})).json()).toEqual({code:'ACTIVATED'});
  expect(calls).toBe(1);
});

test('el primer ingreso limpia el fragmento y verifica la repetición',async({page})=>{
  let sent=0;
  await page.route('**/functions/v1/activate-team',async r=>{
    sent++;
    await r.fulfill({status:201,json:{code:'ACTIVATED'},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/activar.html#'+'a'.repeat(64));
  await expect(page.locator('form')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.locator('[type=email]').fill('test@example.org');
  const password=crypto.randomUUID();
  await page.locator('[type=password]').first().fill(password);
  await page.locator('[type=password]').last().fill(crypto.randomUUID());
  await page.locator('button').click();
  await expect(page.locator('[role=status]')).toContainText('no coinciden');
  expect(sent).toBe(0);
  await page.locator('[type=password]').last().fill(password);
  await page.locator('button').click();
  await expect(page.locator('h1')).toHaveText('Tu cuenta está activa');
  expect(sent).toBe(1);
});

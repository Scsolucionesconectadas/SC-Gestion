import {expect,test} from '@playwright/test';

async function openPortal(page){
  await page.route(url => url.pathname === '/assets/js/config.js',r=>r.fulfill({contentType:'application/javascript',
    body:"window.SC_CONFIG={SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_PUBLISHABLE_KEY:'mock'}"}));
  await page.route('**/supabase-js@*/+esm',r=>r.fulfill({contentType:'application/javascript',body:`
    export function createClient(url,key,options){
      if(options.auth.persistSession||options.auth.detectSessionInUrl)throw Error();
      window.reads=0;
      return {
        auth:{
          signInWithPassword:async({email})=>({error:email==='bad@example.invalid'?{}:null}),
          signOut:async()=>({}),
          mfa:{
            getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:'aal2'}}),
            listFactors:async()=>({data:{totp:[{status:'verified',id:'fixture'}]}}),
            challengeAndVerify:async({code})=>({error:code==='123456'?null:{}})
          }
        },
        rpc:(name,...args)=>({abortSignal:async()=>{
          if(name==='review_order'){
            window.decision=args[0];
            return {error:null};
          }
          if(name!=='client_portal'||args.length)throw Error();
          window.reads++;
          return {data:window.revoked?[]:[
            {client:'Contacto',company:'Estudio',brand:{color:'#164288',logo:'https://example.invalid/remote.png'},expires_at:new Date(Date.now()+3600000).toISOString(),projects:[{title:'<b>Diseño</b>',progress:60,status:'in_progress'}],quotes:[],
              support:[{title:'Red',status:'working',replies:[{sent_at:'2026-12-10T18:00:00Z',body:'Revisión de <b>acceso</b>'}]}],
              orders:[{id:'a',revision:2,title:'Entrega',time:'14:30',minutes:45,status:window.decision?'approved':'pending'}]},
            {client:'Tienda',company:'Vinoteca',expires_at:new Date(Date.now()+3600000).toISOString(),billing:[{title:'DOC-35',amount:320,balance:120,currency:'ARS',status:'partially_paid'}]}
          ]};
        }})
      };
    }`}));
  await page.goto('/portal.html');
}
test('portal con MFA, cambio de cuenta, aislamiento de sesión y revocación',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await openPortal(page);
  const login=async email=>{
    await page.locator('#email').fill(email);
    await page.locator('#password').fill('fixture');
    await page.locator('#credentials button').click();
  };
  await login('bad@example.invalid');
  await expect(page.locator('#message')).toContainText('No pudimos');
  await login('pilot@example.invalid');
  await page.locator('#code').fill('000000');
  await page.locator('#verify button').click();
  await expect(page.locator('#message')).toContainText('código');
  expect(await page.evaluate(()=>window.reads)).toBe(0);
  await page.locator('#code').fill('123456');
  await page.locator('#verify button').click();
  const records=page.locator('#records');
  await expect(page.locator('.brand span')).toHaveText('Estudio');
  await expect(page.locator('.brand img')).toHaveAttribute('src','./assets/img/sc-isotipo-color.webp');
  await expect(records).toContainText('<b>Diseño</b>');
  await expect(records).toContainText('60%');
  await expect(records).toContainText('Todavía no hay registros');
  await expect(records).not.toContainText('DOC-35');
  await records.locator('details summary').click();
  await expect(records.locator('details p')).toHaveText('Revisión de <b>acceso</b>');
  await expect(records.locator('details p b')).toHaveCount(0);
  await page.locator('#query').fill('revision');
  await expect(records).toContainText('Red');
  await page.locator('#query').fill('diseno');
  await expect(records).toContainText('Diseño');
  await expect(records).not.toContainText('Entrega');
  await page.locator('#section').selectOption('orders');
  await expect(records).toContainText('Sin coincidencias');
  await page.locator('#reset').click();
  page.once('dialog',dialog=>dialog.accept());
  await records.getByRole('button',{name:'Aprobar'}).click();
  await expect(records).toContainText('Aprobada');
  expect(await page.evaluate(()=>window.decision)).toEqual({job:'a',expected:2,accept:true});
  await expect(records.getByRole('button',{name:'Aprobar'})).toHaveCount(0);
  for(const width of [1440,820,390,320]){
    await page.setViewportSize({width,height:850});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.locator('#accounts').selectOption({index:1});
  await expect(records).toContainText('DOC-35');
  await expect(page.locator('.brand span')).toHaveText('SC Gestión');
  expect(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--blue'))).toBe('');
  await expect(records).toContainText('Saldo pendiente');
  await expect(records).toContainText('120,00');
  await expect(page.locator('#section option')).toHaveCount(2);
  await expect(records).not.toContainText('Diseño');
  await page.evaluate(()=>window.revoked=true);
  await page.locator('#refresh').click();
  await expect(page.locator('#feedback')).toContainText('No hay accesos');
  await expect(records).toBeEmpty();
  await page.locator('#leave').click();
  await expect(page.locator('#credentials')).toBeVisible();
  expect(errors).toEqual([]);
});

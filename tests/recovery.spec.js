import { expect, test } from '@playwright/test';
import { contactAddress, verifiedAddress, verifyContact } from '../supabase/functions/account-recovery/verification.ts';

function recoveryFixture(){
  const account = {id: 'test-owner', factors: []};
  const profile = {email: 'owner@example.test', active: true};
  const record = {user_id: account.id};
  let sent;
  const admin = {
    auth: { getUser: async () => ({data: {user: account}}) },
    rpc: async (_name, args) => {
      Object.assign(record, {pending_email: args.p_email, challenge_hash: args.p_hash, expires_at: new Date(Date.now()+900000).toISOString()});
      return {data:true};
    },
    from(table){
      const row = table === 'profiles' ? {...profile, id: account.id} : record;
      let matches = true;
      let patch;
      return {
        select(){ return this; },
        eq(key,value){ matches &&= row[key] === value; return this; },
        gt(key,value){ matches &&= row[key] > value; return this; },
        update(fields){ patch=fields; return this; },
        single(){ return this.maybeSingle(); },
        async maybeSingle(){
          if(matches && patch)Object.assign(row,patch);
          return {data: matches ? row : null};
        }
      };
    }
  };
  const call = (body, {aal='aal1', age=0}={}) => {
    const claims={aal, amr:[{method:'password', timestamp:Math.floor(Date.now()/1000)-age}]};
    const token='fixture.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture';
    return verifyContact(admin, token, body, (payload,status)=>({payload,status}),
      async value=>value, async (email,code)=>{sent={email,code};return true});
  };
  return {profile, record, admin, account, call, email:()=>sent};
}

test('la dirección de recuperación exige prueba de titularidad asociada a esa cuenta', async () => {
  const {call, profile, record, admin, account, email}=recoveryFixture();
  expect(contactAddress('usuario@crm.sc.local')).toBe('');
  expect(await verifiedAddress(admin,account.id,profile.email)).toBe(false);
  expect((await call({action:'request-code'})).status).toBe(200);
  const {code}=email();
  expect((await call({action:'confirm-code',code:'INCORRECTO'})).status).toBe(422);
  record.expires_at='2000-01-01T00:00:00.000Z';
  expect((await call({action:'confirm-code',code})).status).toBe(422);
  await call({action:'request-code'});
  const fresh=email().code;
  const original=profile.email;
  profile.email='updated@example.test';
  expect((await call({action:'confirm-code',code:fresh})).status).toBe(422);
  profile.email=original;
  expect((await call({action:'confirm-code',code:fresh})).status).toBe(200);
  expect((await call({action:'confirm-code',code:fresh})).status).toBe(422);
  expect(await verifiedAddress(admin,account.id,original)).toBe(true);
  expect(await verifiedAddress(admin,'other-user',original)).toBe(false);
  expect(await verifiedAddress(admin,account.id,'updated@example.test')).toBe(false);
});

test('la verificación del correo requiere inicio reciente y segundo factor cuando está activo', async () => {
  const {call,account,email}=recoveryFixture();
  expect((await call({action:'request-code'},{age:1000})).status).toBe(403);
  account.factors.push({status:'verified'});
  expect((await call({action:'request-code'})).status).toBe(403);
  expect(email()).toBeUndefined();
  expect((await call({action:'request-code'},{aal:'aal2'})).status).toBe(200);
});

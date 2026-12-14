import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compare} from '../scripts/compare-sc-copy.mjs';

const names=['schema.migrations','schema.tables','schema.policies','schema.triggers','schema.realtime','auth.users',
  'auth.identities','public.profiles','public.memberships','public.organizations','public.prospects','public.interactions',
  'storage.buckets','storage.objects','public.clients'];
const fixture=()=>({version:1,disabled_rls:0,checked:Object.fromEntries(names.map(name=>[name,[155,'f'.repeat(64)]]))});

test('admite JSON de la CLI y del editor SQL',()=>{
  assert.deepEqual(compare([{sc_manifest:JSON.stringify(fixture())}],{rows:[{sc_manifest:fixture()}]}),[]);
});
test('detecta datos alterados, tablas sin filas y tablas nuevas',()=>{
  const dest=fixture();
  dest.checked['auth.users'][1]='0'.repeat(64);
  delete dest.checked['storage.objects'];
  delete dest.checked['public.clients'];
  dest.checked['public.tasks']=[1,'a'.repeat(64)];
  assert.deepEqual(compare(fixture(),dest),['auth.users','storage.objects','otra relación','otra relación']);
});
test('dos copias incompletas o dos versiones con RLS deshabilitada no habilitan el cambio',()=>{
  const dest=fixture();
  dest.checked['public.prospects'][0]=64;
  assert.deepEqual(compare(dest,dest),['public.prospects']);
  dest.disabled_rls=1;
  assert.throws(()=>compare(dest,dest));
  assert.throws(()=>compare(null,fixture()));
  assert.throws(()=>compare([{sc_manifest:fixture()},{sc_manifest:fixture()}],fixture()));
});

// Run with node --test. The Edge function receives only simulated dependencies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../supabase/functions/communications/index.ts',import.meta.url),'utf8');
const code=stripTypeScriptTypes(source.replace(/^import .*?;\r?\n/,''));
const id='ff4129e2-5760-4b56-baaa-0123456789ab';
const file='org/pre/2/seller/'+id+'/PRE-1-v2.pdf';
async function simulate({changes={},version=2,pdf='%PDF-1.7'}={}){
  let handler;
  const sent=[],reads=[];
  const msg={id,organization_id:'org',created_by:'seller',related_type:'proposal',related_id:'pre',
    quote_version:2,quote_updated_at:'2026-12-01',status:'queued',to_addresses:['test@example.invalid'],
    attachment_paths:[file],...changes};
  const supabase={
    auth:{getUser:async()=>({data:{user:{id:'seller'}}})},
    rpc:async()=>({data:true}),
    from:table=>({
      select(){return this},eq(){return this},gte(){return {count:0}},update(){return this},
      maybeSingle:async()=>({data:table==='proposals'?{status:'aprobada',version,updated_at:'2026-12-01'}:msg})
    }),
    storage:{from:bucket=>({download:async path=>{
      reads.push([bucket,path]);
      return {data:new Blob([pdf],{type:'application/pdf'})};
    }})}
  };
  runInNewContext(code,{Response,TextDecoder,Uint8Array,AbortSignal,btoa,createClient:()=>supabase,
    Deno:{serve:f=>{handler=f},env:{get:()=> 'local'}},
    fetch:async(url,options)=>{sent.push(JSON.parse(options.body));return Response.json({id:'simulated'})}});
  const res=await handler(new Request('http://localhost/',{method:'POST',body:JSON.stringify({message_id:id})}));
  return {status:res.status,sent,reads};
}

test('el proveedor simulado recibe el PDF elegido de la versión vinculada',async()=>{
  const {sent,reads,status}=await simulate();
  assert.equal(status,200);assert.deepEqual(reads,[['sales-mail',file]]);
  assert.equal(sent.length,1);assert.equal(sent[0].attachments[0].filename,'PRE-1-v2.pdf');
});

test('no se envían borradores, versiones cambiadas, archivos internos ni PDF con formato inválido',async()=>{
  for(const [options,expected] of [
    [{changes:{status:'draft'}},403],[{changes:{created_by:'other'}},403],[{version:3},409],
    [{changes:{attachment_paths:['org/proposals/private/file.pdf']}},400],[{pdf:'invalid'},422]
  ]){
    const result=await simulate(options);
    assert.equal(result.status,expected);assert.equal(result.sent.length,0);
  }
});

test('los comprobantes conservan su depósito de archivos original',async()=>{
  const {sent,reads}=await simulate({changes:{related_type:'invoice',attachment_paths:['org/invoice.pdf']}});
  assert.deepEqual(reads,[['generated-pdfs','org/invoice.pdf']]);assert.equal(sent.length,1);
});

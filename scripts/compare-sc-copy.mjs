// Compare two one-row JSON exports of scripts/sql/verify-sc-copy.sql.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const minimum={
  'schema.migrations':55,'schema.tables':73,'schema.policies':175,'schema.triggers':69,'schema.realtime':1,
  'private.sc_operators':1,'private.sc_subscriptions':1,
  'auth.users':3,'auth.identities':3,'public.profiles':3,'public.memberships':3,'public.organizations':1,
  'public.prospects':65,'public.interactions':66,'storage.buckets':4,'storage.objects':4
};

function validate(input){
  const rows=input?.rows??input;
  if(Array.isArray(rows)&&rows.length!==1)throw Error('manifest');
  const record=Array.isArray(rows)?rows[0]:rows;
  const value=record?.sc_manifest??record;
  const report=typeof value==='string'?JSON.parse(value):value;
  if(report?.version!==1||report.disabled_rls!==0||!report.checked||Array.isArray(report.checked))throw Error('manifest');
  for(const [key,entry] of Object.entries(report.checked)){
    if(!/^(public|private|schema|auth|storage)\.[a-z_]+$/.test(key)||!Array.isArray(entry)||entry.length!==2||
       !Number.isSafeInteger(entry[0])||entry[0]<1||!(/^[a-f0-9]{64}$/).test(entry[1]))throw Error('manifest');
  }
  return report.checked;
}

export function compare(source,target){
  const left=validate(source),right=validate(target);
  const differences=[];
  for(const name of new Set([...Object.keys(minimum),...Object.keys(left),...Object.keys(right)])){
    const [count,signature]=left[name]||[];
    if(!count||count<(minimum[name]||1)||count!==right[name]?.[0]||signature!==right[name]?.[1]){
      differences.push(Object.hasOwn(minimum,name)?name:'otra relación');
    }
  }
  return differences;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const paths=process.argv.slice(2).map(file=>resolve(file));
    if(paths.length!==2||paths[0]===paths[1])throw Error('files');
    const issues=compare(...paths.map(file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))));
    if(issues.length){
      console.error('Migración pendiente. Revisar '+[...new Set(issues)].join(', ')+'.');
      process.exitCode=1;
    }else{
      console.log('Inventarios coincidentes. Aún falta validar los archivos, el acceso, las funciones y la tarea programada.');
    }
  }catch{
    console.error('Revisá los dos informes, su formato JSON y que todas las tablas públicas tengan RLS.');
    process.exitCode=2;
  }
}

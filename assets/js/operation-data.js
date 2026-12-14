import { allowed } from './industries.js';

export const transitions = {
  agenda: {new:'confirmed',confirmed:'done',arrived:'done'},
  orders: {new:'started',started:'ready',ready:'done'}
};

function failure(code) {throw Object.assign(new Error(code),{code})}
export function operationError(error){
  if(error.code==='23P01')return 'Ese recurso ya está reservado en ese horario. Cambiá la hora o el recurso.';
  if(error.code==='23505')return 'El registro ya existe. Revisá el código y el lote o actualizá la vista.';
  if(error.message==='insufficient_stock')return 'Stock insuficiente. Actualizá el inventario y revisá la cantidad.';
  if(error.code==='stale')return 'El estado cambió. Actualizá la vista antes de continuar.';
  if(error.code==='42501')return 'Revisá los permisos y los módulos activos en tu empresa.';
  if(error.code==='23514')return 'Revisá el estado y los valores ingresados.';
  return 'No se pudo confirmar la operación. Actualizá la vista antes de volver a intentar.';
}

// Read all authorized pages for export and totals. Stable cursor even with a server row cap.
export async function rows(app,org,table,kind){
  if(app.mode==='demo')return (app.data[table]||[]).filter(row=>
    row.organization_id===org && (!kind || row.kind===kind));
  const items=[];
  for(;;){
    if(app.activeOrganization?.id!==org)failure('stale');
    let query=app.supabase.from(table).select('*').eq('organization_id',org).order('id').limit(500);
    if(kind)query=query.eq('kind',kind);
    if(items.length)query=query.gt('id',items.at(-1).id);
    const {data,error}=await query;
    if(error)throw error;
    if(!data.length)return items;
    items.push(...data);
  }
}

export async function readOperations(app,org,key){
  if(!allowed(app,key))failure('42501');
  if(transitions[key])return {jobs:await rows(app,org,'service_jobs',key)};
  const [items,moves]=await Promise.all([
    rows(app,org,'stock_items'),rows(app,org,'stock_movements',key==='sales'?'sale':null)
  ]);
  return {items,moves:moves.filter(row=>row.kind!=='sale'||allowed(app,'sales'))};
}

export async function backupOperations(app,org){
  const result={profile:app.data.industry};
  if(!result.profile || result.profile.organization_id!==org)failure('stale');
  for(const kind of ['agenda','orders'])if(allowed(app,kind))result[kind]=await rows(app,org,'service_jobs',kind);
  if(allowed(app,'stock'))Object.assign(result,await readOperations(app,org,'stock'));
  return result;
}

function checkWrite(app,key,org){
  if(app.activeOrganization?.id!==org||!allowed(app,key,'write'))failure('42501');
}
function overlaps(a,b){
  const start=value=>Date.parse(value.starts_at+'Z');
  return a.resource.trim().toLowerCase()===b.resource.trim().toLowerCase() &&
    start(a)<start(b)+b.minutes*60000 && start(b)<start(a)+a.minutes*60000;
}
function insertDemo(app,table,row){
  const list=app.data[table]??=[];
  if(list.some(other=>other.id===row.id))failure('23505');
  const sameCompany=other=>other.organization_id===row.organization_id;
  if(table==='service_jobs'){
    row.status='new';
    if(row.kind==='agenda'&&list.some(other=>sameCompany(other)&&other.kind==='agenda'&&
      other.status!=='cancelled'&&overlaps(other,row)))failure('23P01');
  }else if(table==='stock_items'){
    if(list.some(item=>sameCompany(item)&&item.sku.toLowerCase()===row.sku.toLowerCase()&&
      item.lot.toLowerCase()===row.lot.toLowerCase()))failure('23505');
    row.units=0;
  }else{
    const item=(app.data.stock_items||[]).find(entry=>sameCompany(entry)&&entry.id===row.item_id);
    if(!item)failure('stale');
    const balance=item.units+(row.kind==='in'?row.units:-row.units);
    if(balance<0)failure('insufficient_stock');
    item.units=balance;
  }
  list.push({...row,created_by:app.currentUser.id,created_at:new Date().toISOString()});
  app.saveDemo();
}

export async function addOperation(app,org,key,id,form){
  checkWrite(app,key,org);
  const values=new FormData(form);
  const fields=Object.fromEntries(values);
  const row={organization_id:org,id};
  let table;
  if(transitions[key]){
    table='service_jobs';
    const client=app.data.clients.find(item=>item.id===fields.client_id&&item.status==='active'&&item.organization_id===org);
    if(!client)failure('stale');
    Object.assign(row,{kind:key,client_id:client.id,title:fields.title.trim(),resource:fields.resource.trim(),
      starts_at:fields.starts_at,minutes:Number(fields.minutes)});
    if(!row.title||!row.resource)failure('23514');
  }else if(form.dataset.form==='item'){
    table='stock_items';
    const variant=values.getAll('variant').map(value=>value.trim()).filter(Boolean).join(' · ');
    Object.assign(row,{name:fields.name.trim(),sku:fields.sku.trim(),variant,lot:fields.lot.trim(),
      expires_on:fields.expires_on||null,minimum:Number(fields.minimum)});
    if(!row.name||!row.sku)failure('23514');
  }else{
    table='stock_movements';
    Object.assign(row,{kind:key==='sales'?'sale':fields.kind,item_id:fields.item_id,units:Number(fields.units)});
    if(key==='sales')Object.assign(row,{currency:app.activeOrganization.default_currency,unit_price:Number(fields.unit_price)});
  }
  if(app.mode==='demo')return insertDemo(app,table,row);
  const {error}=await app.supabase.from(table).insert(row);
  if(error)throw error;
}

export async function stepJob(app,org,job,status){
  checkWrite(app,job.kind,org);
  const next=transitions[job.kind][job.status];
  const reception=job.kind==='agenda'&&job.status==='confirmed'&&status==='arrived';
  if(!next||(!reception&&![next,'cancelled'].includes(status))||job.organization_id!==org)failure('stale');
  if(app.mode==='demo'){
    job.status=status;
    app.saveDemo();
    return;
  }
  const {data,error}=await app.supabase.from('service_jobs').update({status})
    .eq('organization_id',org).eq('id',job.id).eq('status',job.status).select('id').maybeSingle();
  if(error)throw error;
  if(!data)failure('stale');
}

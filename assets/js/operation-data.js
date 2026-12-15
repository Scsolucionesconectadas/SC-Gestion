import {serviceRules,reportReady} from './service-rules.js?v=20261214z';
import { allowed } from './industries.js';
import { conflict } from './schedule.js?v=20261214q';

export const transitions = {
  agenda: {new:'confirmed',confirmed:'done',arrived:'done'},
  orders: {new:'started',started:'ready',ready:'done'}
};

function failure(code) {throw Object.assign(new Error(code),{code})}
export function operationError(error){
  if(error.message==='report_required'||error.code==='report_required')return 'Abrí Parte y archivos y completá el requisito de entrega de la empresa.';
  if(error.code==='23P01')return 'Ese recurso ya está reservado o el profesional no está disponible. Revisá la hora, el profesional y la sala.';
  if(error.message==='outside_schedule')return 'El horario queda fuera de los días u horas de atención de la empresa.';
  if(error.message==='unknown_schedule')return 'Elegí un profesional y recurso habilitados en Configuración.';
  if(error.message==='approval_required')return 'El cliente aún no aprobó esta orden.';
  if(error.code==='23505')return 'El registro ya existe. Revisá el código, lote y depósito o actualizá la vista.';
  if(error.code==='40001')return 'El registro cambió. Actualizá la vista y revisá el saldo o el horario.';
  if(error.message==='different_product')return 'El código y lote del destino corresponden a otro producto, variante o vencimiento.';
  if(error.message==='lot_expired')return 'El lote está vencido. Elegí otro lote para vender.';
  if(error.message==='count_difference')return 'Ingresá un conteo diferente del saldo actual.';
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
  const leads=key==='stock'?await rows(app,org,'depot_leads'):[];
  return {items,leads,moves:moves.filter(row=>(row.kind!=='sale'||allowed(app,'sales'))&&(key!=='sales'||!row.ticket_id))};
}

export async function backupOperations(app,org){
  const result={profile:app.data.industry};
  if(!result.profile || result.profile.organization_id!==org)failure('stale');
  for(const kind of ['agenda','orders'])if(allowed(app,kind))result[kind]=await rows(app,org,'service_jobs',kind);
  if(allowed(app,'stock'))Object.assign(result,await readOperations(app,org,'stock'));
  if(allowed(app,'sales')&&app.hasPermission('pos.use')){
    for(const table of ['pos_sessions','pos_tickets','pos_catalog'])result[table]=await rows(app,org,table);
  }
  return result;
}

function checkWrite(app,key,org){
  if(app.activeOrganization?.id!==org||!allowed(app,key,'write'))failure('42501');
}
function insertDemo(app,table,row){
  const list=app.data[table]??=[];
  if(list.some(other=>other.id===row.id))failure('23505');
  const sameCompany=other=>other.organization_id===row.organization_id;
  if(table==='service_jobs'){
    row.status='new';row.revision=0;
    const err=row.kind==='agenda'&&conflict(list,row,app.data.industry);
    if(err)failure(err);
  }else if(table==='stock_items'){
    if(list.some(item=>sameCompany(item)&&item.sku.toLowerCase()===row.sku.toLowerCase()&&
      item.lot.toLowerCase()===row.lot.toLowerCase()&&depotOf(item).toLowerCase()===row.depot.toLowerCase()))failure('23505');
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

export const depotOf=item=>item.depot||'Principal';
const calendars=new Map();
export function expiry(app,item){
  if(!item.expires_on)return '';
  const timeZone=app.activeOrganization.timezone||'America/Argentina/Buenos_Aires';
  if(!calendars.has(timeZone))calendars.set(timeZone,new Intl.DateTimeFormat('sv-SE',{timeZone}));
  const today=calendars.get(timeZone).format(new Date());
  const days=(Date.parse(item.expires_on)-Date.parse(today))/86400000;
  return days<0?'expired':days<=30?'soon':'';
}

async function controlStock(app,team,id,fields){
  const target=fields.item_id,expected=Number(fields.expected),operation=fields.kind;
  const quantity=Number(fields.units),note=fields.note.trim(),destination=fields.destination?.trim()||null;
  if(note.length<3||!Number.isInteger(quantity)||quantity<0)failure('23514');
  if(app.mode!=='demo'){
    const {error}=await app.supabase.rpc('stock_control',{team,target,expected,operation,quantity,note,destination,event_id:id});
    if(error)throw error;
    return;
  }
  const data=app.data,items=data.stock_items;
  const src=items.find(i=>i.id===target&&i.organization_id===team);
  if(!src||src.units!==expected)failure('40001');
  const moves=data.stock_movements??=[];
  if(moves.some(m=>m.id===id))failure('23505');
  const base={organization_id:team,reason:note,created_by:app.currentUser.id,created_at:new Date().toISOString()};
  if(operation==='count'){
    const delta=quantity-expected;
    if(!delta||Math.abs(delta)>1000000)throw Error('count_difference');
    moves.push({...base,id,item_id:target,kind:delta>0?'in':'out',units:Math.abs(delta),counted_before:expected,counted_after:quantity});
    src.units=quantity;
  }else{
    const key=s=>s.trim().toLowerCase();
    if(!destination||key(destination)===key(depotOf(src))||quantity<1||quantity>expected)failure('23514');
    let dest=items.find(i=>i.organization_id===team&&key(i.sku)===key(src.sku)&&key(i.lot)===key(src.lot)&&key(depotOf(i))===key(destination));
    if(dest&&(dest.expires_on!==src.expires_on||dest.name!==src.name||dest.variant!==src.variant))throw Error('different_product');
    if(!dest){
      dest={...src,id:crypto.randomUUID(),depot:destination,units:0,minimum:0,created_at:base.created_at,created_by:base.created_by};
      items.push(dest);
    }
    src.units-=quantity;dest.units+=quantity;
    moves.push({...base,id,item_id:target,kind:'out',units:quantity,transfer_id:id,peer_depot:depotOf(dest)},
      {...base,id:crypto.randomUUID(),item_id:dest.id,kind:'in',units:quantity,transfer_id:id,peer_depot:depotOf(src)});
  }
  app.saveDemo();
}
export async function addOperation(app,org,key,id,form,jobs=[]){
  checkWrite(app,key,org);
  const values=new FormData(form);
  const fields=Object.fromEntries(values);
  const row={organization_id:org,id};
  let table;
  if(key==='agenda'&&form.dataset.edit){
    const job=jobs.find(j=>j.id===form.dataset.edit&&j.organization_id===org);
    if(!job||!['new','confirmed'].includes(job.status)||job.blocked)failure('stale');
    const patch={resource:fields.resource.trim(),professional:fields.professional.trim()||null,
      starts_at:fields.starts_at,minutes:Number(fields.minutes)};
    if(!patch.resource)failure('23514');
    if(app.mode==='demo'){
      const err=conflict(jobs,{...job,...patch},app.data.industry);
      if(err)failure(err);
      if(Object.keys(patch).some(k=>job[k]!==patch[k])){
        const describe=j=>[j.starts_at.replace('T',' ').slice(0,16),j.minutes+' min',j.resource,j.professional].filter(Boolean).join(' · ');
        (app.data.workEntries??=[]).unshift({organization_id:org,appointment_id:job.id,id:crypto.randomUUID(),
          created_at:new Date().toISOString(),created_by:app.currentUser.id,body:'Reprogramación · '+describe(job)+' → '+describe(patch)});
      }
      Object.assign(job,patch,{revision:(job.revision||0)+1});app.saveDemo();return;
    }
    const {error,data}=await app.supabase.from('service_jobs').update(patch).eq('organization_id',org)
      .eq('id',job.id).eq('revision',job.revision).select('id').maybeSingle();
    if(error)throw error;
    if(!data)failure('stale');
    return;
  }else if(key==='agenda'&&form.dataset.form==='block'){
    table='service_jobs';
    if(!fields.block_name.trim())failure('23514');
    Object.assign(row,{kind:key,blocked:true,title:'No disponible',resource:null,professional:null,
      [fields.target==='resource'?'resource':'professional']:fields.block_name.trim(),
      starts_at:fields.block_start,minutes:Number(fields.block_minutes)});
  }else if(transitions[key]){
    table='service_jobs';
    const client=app.data.clients.find(item=>item.id===fields.client_id&&item.status==='active'&&item.organization_id===org);
    if(!client)failure('stale');
    Object.assign(row,{kind:key,client_id:client.id,title:fields.title.trim(),resource:fields.resource.trim(),
      starts_at:fields.starts_at,minutes:Number(fields.minutes)});
    if(!row.title||!row.resource)failure('23514');
    if(key==='agenda')row.professional=fields.professional?.trim()||null;
    else row.approval=fields.approval||app.data.industry.order_review==='required'?'pending':'none';
  }else if(form.dataset.form==='item'){
    table='stock_items';
    const variant=values.getAll('variant').map(value=>value.trim()).filter(Boolean).join(' · ');
    Object.assign(row,{name:fields.name.trim(),sku:fields.sku.trim(),variant,lot:fields.lot.trim(),
      expires_on:fields.expires_on||null,minimum:Number(fields.minimum),depot:fields.depot?.trim()||'Principal'});
    if(!row.name||!row.sku)failure('23514');
  }else if(key==='stock'&&['count','transfer'].includes(fields.kind)){
    return controlStock(app,org,id,fields);
  }else{
    table='stock_movements';
    if(key==='sales'&&app.mode==='demo'){
      const item=app.data.stock_items?.find(i=>i.id===fields.item_id&&i.organization_id===org);
      if(!item)failure('stale');
      if(expiry(app,item)==='expired')throw Error('lot_expired');
    }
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
  const missed=status==='missed'&&job.kind==='agenda'&&job.status==='confirmed';
  if(missed)status='cancelled';
  if(job.blocked&&status!=='cancelled')failure('stale');
  if(status==='started'&&['pending','declined'].includes(job.approval))failure('approval_required');
  const reception=job.kind==='agenda'&&job.status==='confirmed'&&status==='arrived';
  if(!next||(!reception&&![next,'cancelled'].includes(status))||job.organization_id!==org)failure('stale');
  if(app.mode==='demo'){
    if(job.kind==='orders'&&status==='done'&&!reportReady(serviceRules(app.activeOrganization).delivery,
      (app.data.workEntries||[]).filter(r=>r.organization_id===org&&r.job_id===job.id)))failure('report_required');
    job.status=status;job.missed=missed;job.revision=(job.revision||0)+1;
    app.saveDemo();
    return;
  }
  const {data,error}=await app.supabase.from('service_jobs').update(missed?{status,missed:true}:{status}).eq('revision',job.revision)
    .eq('organization_id',org).eq('id',job.id).eq('status',job.status).select('id').maybeSingle();
  if(error)throw error;
  if(!data)failure('stale');
}

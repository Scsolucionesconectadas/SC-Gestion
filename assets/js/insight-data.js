import {allowed} from './industries.js';
import {viewAllowed} from './module-store.js?v=20261214k';
import {cents,invoiceBalances} from './financials.js?v=20261214r';

export const periods=[0,7,30,90];
export const effects={off:'Desactivada',highlight:'Destacar el resultado',expand:'Abrir el detalle'};
const topic=(view,source,label,date,title,words)=>({view,source,label,date,title,words});
export const catalog={
  today:topic('followups','Seguimientos','Mi agenda comercial','próximo seguimiento','¿Qué oportunidades debería atender hoy?','prioridad prioridades pendientes vencidas mis seguimientos deberiamos debo atender'),
  follow:topic('followups','Seguimientos','Mis seguimientos vencidos','próximo seguimiento','¿Cuántos seguimientos míos están vencidos?','atrasados vencidas'),
  tasks:topic('tasks','Tareas','Mis tareas abiertas','vencimiento','¿Cuántas tareas tengo pendientes?','mis tengo abiertas asignadas hacer'),
  clients:topic('clients','Clientes','Clientes activos','alta','¿Cuántos clientes activos hay?','altas nuevos'),
  quotes:topic('budgets','Presupuestos','Presupuestos enviados','envío','¿Cuántos presupuestos enviados esperan respuesta?','pendientes propuestas sin responder'),
  billing:topic('billing','Administración','Saldos por cobrar','emisión','¿Qué comprobantes tienen saldo pendiente?','clientes deben cobranza cobrar pagos pendientes facturas deuda saldos'),
  stock:topic('operations','Inventario','Lotes en mínimo','alta','¿Cuántos lotes llegaron al mínimo de stock?','productos bajos reponer'),
  agenda:topic('operations','Agenda','Turnos por confirmar','turno','¿Cuántos turnos esperan confirmación?','citas confirmar pendientes'),
  orders:topic('operations','Órdenes','Órdenes listas','inicio','¿Cuántas órdenes están listas para entregar?','pedidos listos entrega')
};

export function available(app,key,op){
  const org=app.activeOrganization?.id,member=app.currentMembership,cfg=app.data.industry;
  if(!org||!app.currentUser?.id||!member?.active||member.organization_id!==org||
    member.user_id!==app.currentUser.id||cfg?.organization_id!==org||!Object.hasOwn(catalog,key))return false;
  if(op!=='help'&&!viewAllowed(app,'reports'))return false;
  if(['preview','save'].includes(op)&&member.role!=='owner')return false;
  if(key==='clients')return app.hasPermission('clients.view');
  if(key==='billing'&&app.mode==='demo'&&!['owner','admin','accounting'].includes(member.role))return false;
  const {view}=catalog[key];
  return view==='operations'?allowed(app,key):viewAllowed(app,view);
}

export function matches(topic,query){
  const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const text=clean([topic.title,topic.words,topic.source,topic.label].join(' '));
  return clean(query).split(' ').filter(w=>!['que','de','la','los','el','por','para','hay','tienen','me','en','las','estan'].includes(w))
    .every(w=>text.includes(w));
}

function demoRows(app,key,day,date){
  const org=app.activeOrganization.id,user=app.currentUser.id;
  function read(table){
    const data=app.data[table];
    // The demo creates these collections on the first job or stock movement.
    if(data===undefined&&['stock_items','service_jobs'].includes(table))return [];
    if(!Array.isArray(data))throw Error('incomplete');
    return data.filter(r=>r.organization_id===org);
  }
  const row=(r,title,detail,ref,amount=null)=>({record_id:r.id,title,detail,ref_date:ref||null,
    amount,currency:amount==null?null:r.currency});
  switch(key){
    case 'tasks':return read('tasks').filter(r=>r.assigned_to===user&&['pendiente','en_progreso'].includes(r.status))
      .map(r=>row(r,r.title,r.status==='pendiente'?'Pendiente':'En progreso',date(r.due_at)));
    case 'today':
    case 'follow':return read('prospects').filter(r=>r.owner_id===user&&r.next_followup&&app.stageType(r.status)==='open'&&
      (r.next_followup<day||key==='today'&&r.next_followup===day))
      .map(r=>row(r,r.business_name,r.next_action||app.stageLabel(r.status),r.next_followup));
    case 'clients':return read('clients').filter(r=>r.status==='active'&&!r.merged_into_id)
      .map(r=>row(r,r.business_name,r.city||'Cliente activo',date(r.created_at)));
    case 'quotes':return read('proposals').filter(r=>r.status==='enviada')
      .map(r=>row(r,r.project_name||r.title,r.document_code||'Enviado',date(r.sent_at),r.amount));
    case 'billing':{
      if(app.data.collectionsUnavailable)throw Error('incomplete');
      const names=new Map(app.hasPermission('clients.view')?read('clients').map(c=>[c.id,c.business_name]):[]);
      return invoiceBalances(read('invoices'),read('payments')).filter(r=>!r.is_fiscal&&r.balance>0)
        .map(r=>row(r,names.get(r.client_id)||r.internal_number||'Comprobante',
          [r.internal_number,r.due_date&&r.due_date<day?'Vencido':'Saldo pendiente'].filter(Boolean).join(' · '),r.issue_date,r.balance));
    }
    case 'stock':return read('stock_items').filter(r=>r.units<=r.minimum)
      .map(r=>row(r,r.name,[r.sku,r.lot,r.units+' u. / mínimo '+r.minimum].filter(Boolean).join(' · '),date(r.created_at)));
    case 'agenda':
    case 'orders':return read('service_jobs').filter(r=>r.kind===key&&!r.blocked&&r.status===(key==='agenda'?'new':'ready'))
      .map(r=>row(r,key==='agenda'?'Turno por confirmar':'Orden lista',r.starts_at.slice(11,16)+' · '+r.minutes+' min',r.starts_at.slice(0,10)));
  }
}

// Synthetic workspaces persist settings and event metadata only. Live responses are never cached here.
function demo(app,{org,subject,op,span,idx,threshold,behavior,expected}){
  const ruleKey='sc.insights/'+org+'/'+subject,logKey=ruleKey+'/'+app.currentUser.id;
  const history=JSON.parse(localStorage.getItem(logKey)||'[]');
  if(op==='history')return history;
  const formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:app.activeOrganization.timezone||'America/Argentina/Buenos_Aires'});
  const date=v=>v?formatter.format(new Date(v)):null;
  const day=date(new Date()),age=r=>(Date.parse(day)-Date.parse(r.ref_date))/86400000;
  const all=demoRows(app,subject,day,date);
  const filtered=all.filter(r=>!span||age(r)>=0&&age(r)<span).sort((a,b)=>
    (a.ref_date||'z').localeCompare(b.ref_date||'z')||a.record_id.localeCompare(b.record_id));
  const previous=span?all.filter(r=>age(r)>=span&&age(r)<2*span).length:null;
  const money={};
  for(const r of filtered)if(r.amount!=null&&r.currency)money[r.currency]=(money[r.currency]||0)+cents(r.amount);
  for(const unit of Object.keys(money))money[unit]/=100;
  let rule=op==='help'?null:JSON.parse(localStorage.getItem(ruleKey))||{period:0,minimum:1,effect:'off',revision:0};
  if(['preview','save'].includes(op)){
    if(expected!==rule.revision)throw Error('stale_rule');
    rule={minimum:threshold,effect:behavior,period:span,revision:expected+Number(op==='save')};
    if(op==='save')localStorage.setItem(ruleKey,JSON.stringify(rule));
  }
  const total=filtered.length,effect=rule?.period===span&&rule.effect!=='off'&&total>=rule.minimum?rule.effect:null;
  history.unshift({at:new Date().toISOString(),operation:op,period:span,page:idx,total,effect});
  localStorage.setItem(logKey,JSON.stringify(history.slice(0,20)));
  return {day,total,previous,undated:all.filter(r=>!r.ref_date).length,money,rows:filtered.slice(idx*6,idx*6+6),rule,effect};
}

export async function queryInsight(app,{subject,op,span=0,idx=0,threshold,behavior,expected},signal){
  if(!available(app,subject,op))throw Error('denied');
  const args={org:app.activeOrganization.id,subject,op,span,idx,threshold,behavior,expected};
  if(app.mode==='demo')return demo(app,args);
  const {data,error}=await app.supabase.rpc('company_insight',args).abortSignal(signal);
  if(error){
    if(error.code==='42501')throw Error('denied');
    if(error.code==='40001')throw Error('stale_rule');
    if(error.message==='insight_limit')throw Error('limit');
    if(error.code==='PGRST202')throw Error('missing');
    throw Error('unavailable');
  }
  if(op==='history'){
    if(!Array.isArray(data)||data.length>20)throw Error('incomplete');
  }else if(!Number.isSafeInteger(data?.total)||data.total<0||!Array.isArray(data.rows)||
    data.rows.length!==Math.min(6,Math.max(0,data.total-idx*6))||!data.day||!data.money||
    !Number.isSafeInteger(data.undated)||span&&!Number.isSafeInteger(data.previous)||
    (op!=='help'&&(!periods.includes(data.rule?.period)||!Object.hasOwn(effects,data.rule?.effect)||
      !Number.isInteger(data.rule?.revision)||!Number.isInteger(data.rule?.minimum))))throw Error('incomplete');
  return data;
}

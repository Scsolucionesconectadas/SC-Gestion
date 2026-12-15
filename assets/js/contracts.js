import {openRecord} from './record-dialog.js?v=20261214zc';
import {invoiceBalances,supportBalance} from './financials.js?v=20261214r';
import {usageRows} from './support.js?v=20261214k';

const frequency={1:'Mensual',3:'Trimestral',6:'Semestral',12:'Anual'};
const labelDate=d=>d.split('-').reverse().join('/');
const asDate=d=>d.toISOString().slice(0,10);
const addDays=(day,n)=>asDate(new Date(Date.parse(day+'T00:00:00Z')+86400000*n));
const closed=c=>c.ends_on&&c.next_on>c.ends_on;
const byId=rows=>new Map((rows||[]).map(r=>[r.id,r]));

export function nextBillingDate(start,months){
  const [y,m,d]=start.split('-').map(Number);
  const limit=new Date(Date.UTC(y,m+months,0)).getUTCDate();
  return asDate(new Date(Date.UTC(y,m-1+months,Math.min(d,limit))));
}

export function clearContracts(){
  const dialog=document.getElementById('contractEditor');
  dialog.close();
  dialog.replaceChildren();
  document.getElementById('contracts').replaceChildren();
}

export function renderContracts(app,writable){
  const panel=document.getElementById('contracts'),dialog=document.getElementById('contractEditor');
  const org=app.activeOrganization,user=app.currentUser?.id,store=app.data,{esc,money}=app.format;
  if(!org||!user)return clearContracts();
  const scope=org.id+'/'+user;
  if(dialog.dataset.scope!==scope||!writable||store.contractsUnavailable)clearContracts();
  dialog.dataset.scope=scope;
  if(store.contractsUnavailable){
    panel.innerHTML='<p role="alert">No se pudieron consultar todos los abonos. Actualizá la página.</p>';return;
  }
  const current=()=>app.activeOrganization?.id===org.id&&app.currentUser?.id===user&&
    app.data===store&&dialog.dataset.scope===scope;
  const own=row=>row.organization_id===org.id;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
  const contracts=(store.contracts||[]).filter(own).sort((a,b)=>a.next_on.localeCompare(b.next_on));
  const clients=byId(store.clients.filter(own)),profiles=byId(store.profiles);
  const invoices=byId(store.invoices.filter(own)),periods=(store.servicePeriods||[]).filter(own);
  const balances=byId(invoiceBalances([...invoices.values()],store.payments));
  const usage=byId(store.supportUnavailable?[]:usageRows(app));
  const soon=addDays(today,store.industry?.renewal_notice??7);
  const hours=value=>value.toLocaleString('es-AR')+' h';
  const allowance=period=>{
    const item=usage.get(period.id);
    if(!item)return '';
    const {limit,used,available,excess,warning,percent}=supportBalance(item,store.industry?.usage_notice??80);
    const message=excess?'Excedente por revisar · '+hours(excess):!limit?'Sin horas incluidas':
      !available?'Bolsa agotada':(warning?'Consumo elevado · ':'')+hours(available)+' disponibles';
    return `<div class="fin-usage" data-alert="${warning}">
      <b>${hours(used)} de ${hours(limit)} aprobadas</b>
      ${limit?`<progress aria-label="Consumo de horas" value="${Math.min(used,limit)}" max="${limit}"></progress>`:''}
      <span>${percent==null?'':percent+' % · '}${message}</span></div>`;
  };
  const team=store.organizationMemberships.filter(m=>m.active&&(!m.organization_id||own(m))&&profiles.get(m.user_id)?.active);
  const business=c=>clients.get(c.client_id)?.business_name||'Cliente no disponible';
  const person=c=>profiles.get(c.responsible_id)?.full_name||'Responsable no disponible';
  const price=c=>esc(money(Number(c.fee),c.currency));
  const drafts=new Map();
  for(const s of periods){
    const inv=invoices.get(s.invoice_id);
    if(inv&&['draft','pending_approval'].includes(inv.status))drafts.set(s.contract_id,inv);
  }
  const state=c=>drafts.has(c.id)?'review':closed(c)?'ended':!c.active?'paused':c.next_on<=today?'due':c.next_on<=soon?'soon':'future';
  const states={review:'Por emitir',ended:'Finalizado',paused:'Pausado',due:'Para renovar',soon:'Próximo a renovar',future:'En vigencia'};
  const count=key=>contracts.filter(c=>state(c)===key).length;
  const filter=panel.querySelector('[data-filter]')?.value||'';
  const option=(id,label)=>`<option value="${esc(id)}">${esc(label)}</option>`;
  panel.innerHTML=`<div class="contract-head"><div><span class="eyebrow">SERVICIOS RECURRENTES</span>
    <h2>Abonos y renovaciones</h2><p>${count('due')} para renovar · ${count('soon')} próximos · ${count('review')} por emitir · ${count('future')} en vigencia</p></div>
    <div class="contract-actions">${contracts.length?`<select data-filter aria-label="Filtrar abonos"><option value="">Todos los estados</option>${Object.entries(states).map(([id,label])=>option(id,label)).join('')}</select>`:''}
    ${writable&&app.hasPermission('clients.view')?'<button type="button" class="btn btn-primary" data-new>+ Nuevo abono</button>':''}</div></div>
    <div class="contract-list"></div>`;
  const list=panel.querySelector('.contract-list'),select=panel.querySelector('select');
  function draw(){
    const visible=contracts.filter(c=>!select?.value||state(c)===select.value);
    list.innerHTML=visible.map(c=>{
      const key=state(c);
      return `<article data-contract="${esc(c.id)}">
        <div><b>${esc(c.service)}</b><small>${esc(business(c))} · ${esc(person(c))}</small></div>
        <div><b>${price(c)}</b><small>${frequency[c.interval_months]} · ${Number(c.hours_included)||0} h incluidas</small></div>
        <div><span data-state="${key}">${states[key]}</span><small>${key==='review'?esc(drafts.get(c.id).internal_number):closed(c)?'Fin '+labelDate(c.ends_on):'Próximo período '+labelDate(c.next_on)}</small></div>
        <button type="button" class="btn btn-secondary" data-open>${key==='review'?'Revisar borrador':'Ver abono'}</button></article>`;
    }).join('')||`<p class="contract-empty">${contracts.length?'No hay abonos para ese estado.':'Vinculá un servicio a un cliente para controlar sus renovaciones y preparar un comprobante por período.'}</p>`;
  }
  if(select){select.value=filter;select.onchange=draw}
  draw();
  const newButton=panel.querySelector('[data-new]');
  if(newButton)newButton.onclick=create;
  list.onclick=e=>{
    const button=e.target.closest('[data-open]');
    const contract=button&&contracts.find(c=>c.id===button.closest('article').dataset.contract);
    if(contract&&current())inspect(contract);
  };

  function show(title,content){
    dialog.innerHTML=`<div class="staff-form">
      <div class="staff-head"><h2 id="contractTitle">${esc(title)}</h2>
      <button type="button" data-close class="btn btn-secondary">Cerrar</button></div>
      ${content}<div role="alert"></div></div>`;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.showModal();
  }
  const fail=msg=>{dialog.querySelector('[role=alert]').textContent=msg};
  async function save(local,remote,message){
    if(dialog.inert||!dialog.open||!current()||!writable||!app.hasPermission('billing.write'))return;
    dialog.inert=true;
    try{
      if(app.mode==='demo'){
        const backup={};
        for(const key of ['contracts','servicePeriods','invoices','invoiceItems'])backup[key]=structuredClone(store[key]||[]);
        try{local();app.saveDemo()}catch(error){Object.assign(store,backup);throw error}
      }else{
        const {data,error}=await remote();
        if(error||data===null)throw error||Error('stale');
        if(!current())return;
        await app.reload();
      }
      if(app.activeOrganization?.id===org.id&&app.currentUser?.id===user){
        dialog.close();app.notify(message);
      }
    }catch{
      if(current())fail('No se confirmó el cambio. Actualizá los abonos y revisá los permisos, el responsable y el período.');
    }finally{dialog.inert=false}
  }
  function create(){
    if(!current()||!writable)return;
    const active=[...clients.values()].filter(c=>c.status==='active');
    if(!active.length){
      show('Nuevo abono','<p>Primero necesitás un cliente activo en esta empresa.</p><button type="button" data-clients class="btn btn-primary">Ir a Clientes</button>');
      dialog.querySelector('[data-clients]').onclick=()=>{dialog.close();app.setView('clients')};
      return;
    }
    show('Nuevo abono',`<form class="contract-grid">
      <label>Cliente<select name="client_id" required>${active.map(c=>option(c.id,c.business_name)).join('')}</select></label>
      <label>Proyecto opcional<select name="project_id"></select></label>
      <label class="wide">Servicio<input name="service" required minlength="2" maxlength="140" placeholder="Ej. Mantenimiento del sistema"></label>
      <label>Responsable<select name="responsible_id" required>${team.map(m=>option(m.user_id,profiles.get(m.user_id).full_name)).join('')}</select></label>
      <label>Frecuencia<select name="interval_months">${Object.entries(frequency).map(([n,v])=>option(n,v)).join('')}</select></label>
      <label>Importe por período<input type="number" name="fee" required step="0.01" min="0.01" max="999999999999.99"></label>
      <label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>
      <label>Primera renovación<input type="date" name="starts_on" min="1900-01-01" max="9998-12-31" required value="${today}"></label>
      <label>Fin opcional<input type="date" name="ends_on" max="9999-12-31"></label>
      <label>Horas por período<input name="hours_included" type="number" required value="0" step="0.01" min="0" max="99999.99"></label>
      <label>Días para pagar<input name="due_days" type="number" required min="0" max="365" value="10"></label>
      <small class="wide">Cada renovación se confirma manualmente. El último período se cobra completo aunque se acorte por la fecha de fin.</small>
      <button type="submit" class="btn btn-primary wide">Guardar abono</button></form>`);
    const form=dialog.querySelector('form'),fields=form.elements;
    fields.currency.value=org.default_currency||'ARS';
    fields.client_id.onchange=()=>{
      fields.project_id.innerHTML=option('','Sin proyecto')+(app.hasPermission('projects.view')?
        store.projects.filter(p=>own(p)&&p.client_id===fields.client_id.value).map(p=>option(p.id,p.name)).join(''):'');
    };
    fields.client_id.onchange();
    form.onsubmit=e=>{
      e.preventDefault();
      const row={organization_id:org.id,...Object.fromEntries(new FormData(form))};
      row.service=row.service.trim();row.ends_on||=null;row.project_id||=null;
      for(const field of ['interval_months','fee','hours_included','due_days'])row[field]=Number(row[field]);
      if(row.service.length<2||row.ends_on&&row.ends_on<row.starts_on)return fail('Revisá el servicio y las fechas de vigencia.');
      save(()=>{(store.contracts??=[]).push({...row,id:crypto.randomUUID(),active:true,period_no:0,next_on:row.starts_on})},
        ()=>app.supabase.from('service_contracts').insert(row).select('id').single(),'Abono guardado.');
    };
  }
  function inspect(c){
    const draft=drafts.get(c.id);
    const start=c.next_on,next=nextBillingDate(c.starts_on,(c.period_no+1)*c.interval_months);
    const last=c.ends_on&&c.ends_on<next?c.ends_on:addDays(next,-1);
    const history=periods.filter(p=>p.contract_id===c.id).sort((a,b)=>b.starts_on.localeCompare(a.starts_on));
    const canPrepare=writable&&!draft&&c.active&&!closed(c)&&clients.get(c.client_id)?.status==='active'&&team.some(m=>m.user_id===c.responsible_id);
    show(c.service,`<p>${esc(business(c))} · ${esc(person(c))}</p>
      <div class="contract-summary"><b>${price(c)} · ${frequency[c.interval_months]}</b>
      <p>${Number(c.hours_included)} h incluidas · Pago a ${c.due_days} días desde la emisión</p>
      <p>${draft?'Borrador '+esc(draft.internal_number):closed(c)?'Vigencia finalizada':'Próximo período del '+labelDate(start)+' al '+labelDate(last)}</p>
      <small>La emisión es interna y no fiscal. No envía correos ni registra pagos.</small></div>
      <button class="mini-btn" type="button" data-contract-log>Contrato y notas</button>
      ${canPrepare?'<button class="btn btn-primary" type="button" data-prepare>Preparar borrador</button>':''}
      ${writable&&draft?.status==='draft'?'<button class="btn btn-primary" type="button" data-issue>Emitir comprobante interno</button>':''}
      ${writable&&c.active&&!closed(c)&&!draft&&!canPrepare?'<p>Revisá que el cliente y el responsable sigan activos.</p>':''}
      ${writable&&!closed(c)?`<button class="btn btn-secondary" type="button" data-toggle>${c.active?'Pausar':'Reactivar'} abono</button>
        <form data-assign><label>Responsable<select required name="responsible_id">${team.map(m=>option(m.user_id,profiles.get(m.user_id).full_name)).join('')}</select></label>
        <button class="mini-btn" type="submit">Actualizar responsable</button></form>`:''}
      <h3>Períodos preparados</h3>
      ${store.supportUnavailable?'<p>Falta actualizar el consumo de soporte.</p>':''}
      <div class="fin-periods">${history.map(p=>{
        const i=balances.get(p.invoice_id);
        return `<article><b>${labelDate(p.starts_on)} al ${labelDate(p.ends_on)}</b>
          <span>${esc(i?.internal_number||'Sin comprobante')} · ${({draft:'Borrador',issued:'Emitido',paid:'Pagado',partially_paid:'Pago parcial',cancelled:'Anulado',overdue:'Vencido'})[i?.status]||'En revisión'}</span>
          ${i&&(i.collectible||i.status==='paid')?`<span>Cobrado ${esc(money(i.collected,i.currency))} · Saldo ${esc(money(i.balance,i.currency))}</span>`:''}
          ${allowance(p)}</article>`;
      }).join('')||'<p>Sin comprobantes preparados.</p>'}</div>`);
    dialog.querySelector('[data-contract-log]').onclick=e=>openRecord(app,e.currentTarget,'contract',c,c.service);
    const change=(patch,text)=>save(()=>Object.assign(c,patch),()=>app.supabase.from('service_contracts').update(patch)
      .eq('organization_id',org.id).eq('id',c.id).eq('active',c.active).eq('responsible_id',c.responsible_id).select('id').single(),text);
    const assign=dialog.querySelector('[data-assign]');
    if(assign){
      assign.elements.responsible_id.value=c.responsible_id;
      assign.onsubmit=e=>{e.preventDefault();change({responsible_id:assign.elements.responsible_id.value},'Responsable actualizado.')};
      dialog.querySelector('[data-toggle]').onclick=()=>change({active:!c.active},c.active?'Abono pausado.':'Abono reactivado.');
    }
    if(canPrepare)dialog.querySelector('[data-prepare]').onclick=()=>{
      if(!current()||c.next_on!==start||periods.some(p=>p.contract_id===c.id&&p.starts_on===start))return fail('El período ya fue preparado. Actualizá los abonos.');
      if(!confirm('¿Preparar el período del '+labelDate(start)+' al '+labelDate(last)+' por '+money(c.fee,c.currency)+'?'))return;
      save(()=>{
        const id=crypto.randomUUID();
        const description=c.service+' · '+labelDate(start)+' al '+labelDate(last);
        const ref='AB-'+start.replaceAll('-','')+'-'+c.id.replaceAll('-','').slice(0,12).toUpperCase();
        store.invoices.unshift({id,organization_id:org.id,client_id:c.client_id,project_id:c.project_id,internal_number:ref,
          document_type:'invoice',description,currency:c.currency,total:c.fee,subtotal:c.fee,tax_amount:0,status:'draft',
          issue_date:null,due_date:null,is_fiscal:false,created_at:new Date().toISOString(),created_by:user});
        (store.invoiceItems??=[]).push({id:crypto.randomUUID(),organization_id:org.id,invoice_id:id,description,quantity:1,unit_price:c.fee,subtotal:c.fee});
        (store.servicePeriods??=[]).push({id:crypto.randomUUID(),organization_id:org.id,contract_id:c.id,invoice_id:id,starts_on:start,ends_on:last});
        c.next_on=next;c.period_no++;
      },()=>app.supabase.rpc('prepare_service_period',{company:org.id,contract:c.id,expected_start:start}),'Borrador preparado. Revisalo antes de emitir.');
    };
    const issue=dialog.querySelector('[data-issue]');
    if(issue)issue.onclick=()=>{
      if(!confirm('¿Emitir '+draft.internal_number+' por '+money(draft.total,draft.currency)+' y dejarlo pendiente de cobro?'))return;
      save(()=>Object.assign(draft,{status:'issued',issue_date:today,due_date:addDays(today,c.due_days),approved_by:user}),
        async()=>{const {error}=await app.supabase.rpc('issue_service_period',{company:org.id,document:draft.id});return {error,data:!error}},
        'Comprobante emitido. Ya podés registrar el cobro.');
    };
  }
}

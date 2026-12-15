import {openRecord} from './record-dialog.js';
import {showOrderLog} from './work-records.js?v=20261214z';
import { industries, modules, allowed, healthSectors, templateFor, suggestions } from './industries.js';
import {assignment,blockEditor,mountSchedule} from './schedule.js?v=20261214q';
import {mountDepots} from './depots.js?v=20261214q';
import { addOperation, operationError, readOperations, stepJob, transitions, depotOf, expiry } from './operation-data.js?v=20261214zb';
import {canPos} from './pos-data.js?v=20261214q';
import {renderPos} from './pos.js?v=20261214zb';

const $=id=>document.getElementById(id);
const icon=name=>`<i data-lucide="${name}" aria-hidden="true"></i>`;
const esc=value=>window.SC_APP.format.esc(value);
const refreshIcons=()=>window.lucide?.createIcons();
const shortcuts={clients:['Clientes','clients.view'],projects:['Proyectos','projects.view'],budgets:['Presupuestos','quotes.view'],
  billing:['Administración','billing.view'],pipeline:['Pipeline','crm.view'],tasks:['Tareas','tasks.view'],documents:['Documentos','documents.view']};
const labels={new:'Pendiente',confirmed:'Confirmado',arrived:'En espera',started:'En curso',ready:'Lista para entregar',done:'Finalizado',cancelled:'Cancelado'};
const stepLabels={confirmed:'Confirmar turno',started:'Iniciar trabajo',ready:'Marcar lista',done:'Finalizar turno'};
let selected,renderId=0;

export function clearOperations(){
  renderId++;
  selected=null;
  $('operationsView').replaceChildren();
  $('industryHome').replaceChildren();
  $('industryHome').hidden=true;
  document.querySelector('[data-view="operations"]').hidden=true;
  $('settingsSurface').replaceChildren();
}

export function availableModules(app){
  const sectors=app.data.industry?.sectors||[];
  return [...new Set([...suggestions(sectors),...Object.keys(modules)])].filter(key=>allowed(app,key));
}

const tabInfo={...modules,pos:{title:'Punto de venta',icon:'store'}};
function tabs(app){
  const keys=availableModules(app);
  if(canPos(app))keys.splice(keys.indexOf('sales')+1,0,'pos');
  return keys;
}

export function renderIndustryHome(app){
  const root=$('industryHome'),cfg=app.data.industry,keys=tabs(app);
  document.querySelector('[data-view="operations"]').hidden=!keys.length;
  const primary=industries[cfg?.sectors?.[0]];
  root.hidden=!primary;
  root.replaceChildren();
  if(!primary)return;
  const shortcut=shortcuts[primary.shortcut];
  root.innerHTML=`<strong>${primary.title}</strong><div>${keys.map(key=>
    `<button type="button" class="btn btn-secondary" data-module="${key}">${icon(tabInfo[key].icon)}${tabInfo[key].title}</button>`).join('')}
    ${app.hasPermission(shortcut[1])?`<button type="button" class="btn btn-secondary" data-shortcut>${shortcut[0]} ${icon('arrow-up-right')}</button>`:''}</div>`;
  root.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-shortcut'))return app.setView(primary.shortcut);
    selected=button.dataset.module;
    app.setView('operations');
  };
}

function jobForm(app,key,template,jobs){
  const agenda=key==='agenda',medical=agenda&&app.data.industry.sectors.some(id=>healthSectors.includes(id));
  const resources=[...new Set(jobs.map(row=>row.resource))].sort();
  const clients=app.data.clients.filter(row=>row.status==='active'&&row.organization_id===app.activeOrganization.id);
  if(!clients.length)return '<p>Para empezar, necesitás un cliente activo.</p><button type="button" class="btn btn-secondary" data-clients>Ir a Clientes</button>'+(agenda?blockEditor(app):'');
  return `<form data-form="job">
    <h3>${agenda?'Nuevo turno':'Nueva orden'}</h3>
    ${medical?'<p class="industry-note">Agenda administrativa. Usá datos de prueba y evitá indicar síntomas o diagnósticos.</p>':''}
    <label>${medical?'Paciente':'Cliente'}<select name="client_id" required>
      <option value="">Seleccioná una ficha</option>${clients.map(c=>`<option value="${esc(c.id)}">${esc(c.business_name)}</option>`).join('')}</select></label>
    ${medical?`<label>Tipo de turno<select name="title"><option>Consulta</option><option>Control</option>
      ${app.data.industry.sectors.includes('ophthalmology')?'<option>Estudio oftalmológico</option>':''}</select></label>`:
      `<label>${agenda?'Servicio':'Trabajo'}<input name="title" required maxlength="100" placeholder="Ej. ${template.example}"></label>`}
    ${agenda?assignment(app,jobs,template.resource):`<label>Responsable o equipo<input list="knownResources" name="resource" required maxlength="64" placeholder="Ej. Equipo técnico"></label>
    <datalist id="knownResources">${resources.map(text=>`<option value="${esc(text)}"></option>`).join('')}</datalist>
    <label class="order-check"><input name="approval" type="checkbox" ${app.data.industry.order_review==='required'?'checked disabled':''}> Requerir aprobación del cliente</label>
    <small>Para aprobar, el cliente necesita acceso a Órdenes en su portal. Compartí solo el trabajo acordado.</small>`}
    <div class="job-time"><label>${agenda?'Fecha y hora':'Inicio previsto'}<input type="datetime-local" name="starts_at" required></label>
    <label>Minutos<input type="number" min="5" max="720" required value="${agenda?(app.data.industry.agenda_minutes??30):(app.data.industry.orders_minutes??60)}" name="minutes"></label></div>
    <small>Hora local de la empresa · ${esc(app.activeOrganization.timezone||'Argentina')}</small>
    ${agenda?'<div data-slots class="time-slots"></div><button type="button" class="btn btn-secondary" hidden data-stop-edit>Descartar cambios</button>':''}
    <button class="btn btn-primary" type="submit">${agenda?'Reservar turno':'Crear orden'}</button>
  </form>${agenda?blockEditor(app):''}`;
}
function jobRows(app,key,jobs){
  const medical=key==='agenda'&&app.data.industry.sectors.some(id=>healthSectors.includes(id));
  const clients=new Map(app.data.clients.map(client=>[client.id,client.business_name]));
  const active=row=>!row.blocked&&Boolean(transitions[key][row.status]);
  const open=jobs.filter(active).length;
  jobs.sort((a,b)=>Number(active(b))-Number(active(a))||(active(a)?1:-1)*a.starts_at.localeCompare(b.starts_at));
  return `<h3>${key==='agenda'?'Agenda':'Órdenes'} · ${open} en curso</h3>
    ${jobs.length||key==='agenda'?`${key==='agenda'?'<div class="schedule-calendar" data-calendar></div><label>Profesional<select data-professional></select></label>':''}<div class="job-filters">
      <label>Buscar<input type="search" placeholder="${medical?'Paciente o sala':'Cliente o recurso'}" data-job-search></label>
      <label>Fecha<input type="date" data-job-date></label>
      <button type="button" class="btn btn-secondary" data-clear-filter>Limpiar</button>
    </div><p data-job-empty hidden>Sin resultados para esos filtros.</p>`:''}
    ${jobs.length||key==='agenda'?'':'<p class="ops-empty">Todavía no hay registros para esta empresa.</p>'}
    <div class="ops-list">${jobs.map(row=>{
      const next=transitions[key][row.status];
      const reception=medical&&row.status==='confirmed';
      const nextText=reception?'Registrar llegada':key==='orders'&&next==='done'?'Marcar entregada':stepLabels[next];
      const status=key==='orders'?({new:'Recibida',done:'Entregada',cancelled:'Cancelada'}[row.status]||labels[row.status]):labels[row.status];
      const approval={pending:'Pendiente de aprobación',approved:'Aprobada por el cliente',declined:'Rechazada por el cliente'}[row.approval];
      const blocked=row.blocked||['declined','pending'].includes(row.approval);
      return `<article data-job="${esc(row.id)}" data-state="${row.blocked?'block':esc(row.status)}" data-person="${esc(row.professional||'')}" data-date="${esc(row.starts_at.slice(0,10))}">
        <div class="industry-line"><strong>${esc(row.title)}</strong><span class="ops-status">${row.missed?'No asistió':row.blocked&&next?'Bloqueado':status}</span></div>
        <p>${esc([row.blocked?'':clients.get(row.client_id)||'Ficha no disponible',row.professional,row.resource].filter(Boolean).join(' · '))}</p>
        ${approval?`<p class="job-review">${approval}${row.decided_at?' · '+esc(app.format.fmtDateTime(row.decided_at)):''}</p>`:''}
        <b>${esc(app.format.fmtDateTime(row.starts_at))} · ${Number(row.minutes)} min</b>
        ${key==='agenda'&&!row.blocked?'<div class="ops-actions"><button type="button" class="mini-btn" data-appointment>Notas y archivos</button></div>':''}
        ${key==='orders'?'<div class="ops-actions"><button type="button" class="btn btn-secondary" data-order-log>Parte y archivos</button></div>':''}
        ${row.status==='done'&&!blocked&&!row.missed&&app.canPrepareInvoice(row.client_id)?
          '<div class="ops-actions"><button type="button" class="btn btn-secondary" data-job-invoice>Preparar comprobante</button></div>':''}
        ${next&&allowed(app,key,'write')?`<div class="ops-actions">
          ${!blocked?`<button type="button" class="btn btn-secondary" data-step="${reception?'arrived':next}">${nextText}</button>`:''}
          ${key==='agenda'&&!row.blocked&&row.status!=='arrived'?`<button type="button" class="btn btn-secondary" data-reschedule="${esc(row.id)}">Reprogramar</button>`:''}
          ${row.status==='confirmed'?'<button type="button" class="btn btn-secondary" data-step="missed">No asistió</button>':''}
          <button type="button" class="btn btn-secondary" data-step="cancelled">${row.blocked?'Liberar bloqueo':key==='agenda'?'Cancelar turno':'Cancelar orden'}</button></div>`:''}
      </article>`;
    }).join('')}</div>`;
}

function variantFields(template){
  const layout={
    wine:[['Bodega','Ej. Los Andes'],['Cepa','Ej. Malbec'],['Añada','Ej. 2025']],
    cosmetics:[['Marca','Ej. Aurora'],['Tono','Ej. Natural'],['Presentación','Ej. 50 ml']]
  }[template.id];
  if(!layout)return `<label>${template.variant}<input name="variant" maxlength="100"></label>`;
  return `<fieldset class="variant-fields"><legend>${template.variant}</legend>
    ${layout.map(([label,placeholder])=>`<label>${label}<input name="variant" maxlength="30" placeholder="${placeholder}"></label>`).join('')}
  </fieldset>`;
}
function inventoryForm(app,key,template,items){
  const sale=key==='sales';
  const depots=[...new Set(['Principal',...items.map(depotOf)])];
  const itemForm=`<details ${items.length?'':'open'}><summary>Registrar producto</summary>
    <form data-form="item">
      <label>Producto<input name="name" required maxlength="100"></label>
      <label>Código SKU<input name="sku" maxlength="40" required></label>
      <label>Depósito<input name="depot" list="stockDepots" maxlength="60" required value="${esc(app.data.industry.stock_depot??'Principal')}"></label>
      <datalist id="stockDepots">${depots.map(d=>`<option value="${esc(d)}"></option>`).join('')}</datalist>
      ${variantFields(template)}
      <div class="industry-fields"><label>Lote<input name="lot" maxlength="48"></label>
        <label>Stock mínimo<input name="minimum" type="number" min="0" max="1000000" value="${esc(app.data.industry.stock_minimum??0)}" required></label></div>
      <label>Vencimiento opcional<input name="expires_on" type="date"></label>
      <button class="btn btn-primary" type="submit">Crear producto</button>
    </form></details>`;
  const available=items.filter(item=>!sale||item.units>0&&expiry(app,item)!=='expired');
  if(!available.length)return sale?`<p>Primero registrá existencias disponibles para vender. Se excluyen los lotes vencidos.</p><button type="button" class="btn btn-secondary" data-module="stock">Ver inventario</button>`:itemForm;
  return `${sale?'':itemForm}<form data-form="movement">
    <h3>${sale?'Venta sin cobro en caja':'Mover existencias'}</h3>
    ${sale&&canPos(app)?'<button type="button" class="btn btn-secondary" data-module="pos">Cobrar en Punto de venta</button>':''}
    <label>Producto y lote<select name="item_id" required>${available.map(item=>
      `<option value="${esc(item.id)}" data-balance="${item.units}">${esc([item.name,item.sku,item.lot,depotOf(item)].filter(Boolean).join(' · '))} (${item.units})</option>`).join('')}</select></label>
    ${sale?`<label>Precio unitario (${esc(app.activeOrganization.default_currency)})<input name="unit_price" type="number" min="0.01" max="9999999999.99" step="0.01" required></label>`:
    `<label>Movimiento<select name="kind"><option value="in">Entrada</option><option value="out">Salida por consumo</option>
        <option value="count">Conteo físico</option><option value="transfer">Traslado entre depósitos</option></select></label>
     <input type="hidden" name="expected">
     <label hidden>Depósito de destino<input name="destination" list="stockDepots" maxlength="60" required disabled></label>
     <label hidden>Motivo<input name="note" minlength="3" maxlength="160" required disabled></label>`}
    <label><span data-units>Unidades</span><input name="units" type="number" min="1" max="1000000" value="${sale?esc(app.data.industry.sales_quantity??1):1}" required></label>
    ${sale?'':'<small data-delta aria-live="polite"></small>'}
    ${sale?'<output aria-live="polite"></output><small>Registro interno. Descuenta stock sin emitir factura ni registrar un cobro.</small>':''}
    <button type="submit" class="btn btn-primary">${sale?'Registrar venta':'Guardar movimiento'}</button>
  </form>`;
}
function inventoryRows(app,key,items,moves){
  const byId=new Map(items.map(item=>[item.id,item])),sale=key==='sales';
  const low=items.filter(item=>item.units<=item.minimum);
  const alerts=new Map(items.map(item=>[item.id,expiry(app,item)]));
  const canBuy=app.hasPermission('purchases.view')&&app.hasPermission('purchases.write');
  const expiryCount=status=>items.filter(i=>i.units>0&&alerts.get(i.id)===status).length;
  const amount=row=>Math.round(Number(row.unit_price)*100)*row.units;
  const totals={};
  const balances=new Map();
  if(!sale&&allowed(app,'sales'))for(const m of moves){
    balances.set(m.item_id,(balances.get(m.item_id)||0)+(m.kind==='in'?m.units:-m.units));
  }
  const reconciled=items.filter(i=>i.units===(balances.get(i.id)||0)).length;
  moves.sort((a,b)=>b.created_at.localeCompare(a.created_at));
  if(sale)for(const row of moves)totals[row.currency]=(totals[row.currency]||0)+amount(row);
  return `${sale?`<h3>Ventas registradas · ${moves.length}</h3><p>${Object.entries(totals).map(([currency,total])=>
    esc(currency+' '+app.format.money(total/100,currency))).join(' · ')}</p>`:`
    <h3>Existencias · ${items.length} productos o lotes</h3>
    ${items.length&&allowed(app,'sales')?`<p data-reconciled>${reconciled} de ${items.length} posiciones conciliadas con los movimientos</p>`:''}
    <p>${low.length} en el mínimo o por debajo · Con existencias, ${expiryCount('soon')} por vencer y ${expiryCount('expired')} vencidos</p>
    ${items.length?`<div class="stock-filter"><label>Depósito<select data-depot><option value="">Todos</option>
      ${[...new Set(items.map(depotOf))].map(d=>`<option>${esc(d)}</option>`).join('')}</select></label>
      <label>Alertas<select data-alert><option value="">Todas las posiciones</option><option value="low">Para reponer</option>
      <option value="soon">Vencen en 30 días</option><option value="expired">Vencidos</option></select></label></div>`:''}
    ${items.length?'<label>Buscar producto<input type="search" data-stock-search placeholder="Nombre, código, lote o variante"></label><p data-stock-empty hidden>Sin coincidencias en inventario.</p>':''}
    <div class="ops-list">${items.map(row=>`<article data-product="${esc(row.id)}">
      <div class="industry-line"><strong>${esc(row.name)}</strong><b>${row.units} u.</b></div>
      ${allowed(app,'sales')&&row.units!==(balances.get(row.id)||0)?`<p>Revisar diferencia · Movimientos netos ${balances.get(row.id)||0} u.</p>`:''}
      <p>${esc([row.sku,row.variant,row.lot&&'Lote '+row.lot,depotOf(row)].filter(Boolean).join(' · '))}</p>
      <small>Mínimo ${row.minimum}${row.expires_on?' · Vence '+esc(app.format.fmtDate(row.expires_on)):''}</small>
      ${row.units<=row.minimum?'<span class="ops-status low">Reponer</span>':''}
      ${alerts.get(row.id)==='expired'?'<span class="ops-status expired">Vencido</span>':alerts.get(row.id)==='soon'?'<span class="ops-status low">Vence en 30 días o menos</span>':''}
      ${canBuy&&alerts.get(row.id)!=='expired'&&row.units<=row.minimum?`<div class="ops-actions"><button type="button" class="btn btn-secondary" data-reorder="${esc(row.id)}">Solicitar reposición</button></div>`:''}
    </article>`).join('')||'<p class="ops-empty">Creá un producto y cargá su primera entrada.</p>'}</div>
    <h3>Movimientos</h3>`}
    <div class="ops-list">${moves.map(row=>{
      const item=byId.get(row.item_id);
      return `<article><div class="industry-line"><strong>${esc(item?.name)} · ${esc(item?.sku)} ${esc(item?.lot)}</strong>
        <b>${row.kind==='in'?'+':'−'}${row.units} u.</b></div>
        <p>${row.transfer_id?'Traslado':row.counted_after!=null?'Conteo físico':({in:'Entrada',out:'Consumo',sale:'Venta'})[row.kind]} · ${esc(item?depotOf(item):'')} ${row.peer_depot?esc((row.kind==='out'?' → ':' ← ')+row.peer_depot):''} · ${esc(app.format.fmtDateTime(row.created_at))}</p>
        ${row.reason?`<p>${row.counted_after!=null?row.counted_before+' → '+row.counted_after+' · ':''}${esc(row.reason)}</p>`:''}
        <button type="button" class="mini-btn" data-movement="${esc(row.id)}">Notas y archivos</button>
        ${sale?`<b>${esc(row.currency)} ${esc(app.format.money(amount(row)/100,row.currency))}</b>`:''}</article>`;
    }).join('')||'<p class="ops-empty">Todavía no hay registros.</p>'}</div>`;
}

function bindFilters(body,initial){
  const search=body.querySelector('[data-job-search]'),date=body.querySelector('[data-job-date]');
  if(!search)return;
  const rows=[...body.querySelectorAll('[data-job]')];
  function filter(){
    const query=search.value.trim().toLocaleLowerCase('es');
    const professional=body.querySelector('[data-professional]')?.value;
    for(const row of rows){
      row.hidden=Boolean((professional&&row.dataset.person!==professional)||(date.value&&row.dataset.date!==date.value)||
        !row.textContent.toLocaleLowerCase('es').includes(query));
    }
    body.querySelector('[data-job-empty]').hidden=rows.some(row=>!row.hidden);
  }
  search.value=initial?.search||'';
  date.value=initial?.date||'';
  search.oninput=date.oninput=filter;
  body.querySelector('[data-clear-filter]').onclick=()=>{
    const pick=body.querySelector('[data-professional]');
    if(pick)pick.value='';
    search.value='';date.value='';date.dispatchEvent(new Event('input'));search.focus();
  };
  filter();
}

export async function renderOperations(app,force=false,feedback='',filters,openOrder){
  const root=$('operationsView'),org=app.activeOrganization.id,user=app.currentUser.id;
  const keys=tabs(app);
  if(!keys.length){root.replaceChildren();app.setView('dashboard');return}
  const url=new URL(location.href);
  const question=url.searchParams.get('consulta');
  if(openOrder&&keys.includes('orders'))selected='orders';
  if(!selected&&['stock','agenda','orders'].includes(question)&&keys.includes(question))selected=question;
  if(!selected&&url.searchParams.get('module')==='pos')selected='pos';
  if(!keys.includes(selected))selected=keys[0];
  if(selected==='pos')url.searchParams.set('module','pos');
  else if(url.searchParams.get('module')==='pos')url.searchParams.delete('module');
  if(url.href!==location.href)history.replaceState(history.state,'',url);
  const key=selected,cfg=app.data.industry,write=allowed(app,key==='pos'?'sales':key,'write');
  const stamp=[org,user,key,cfg.revision,keys.join(),write,app.activeOrganization.default_currency,
    ...['discount','refund','manage'].map(k=>canPos(app,k))].join('/');
  if(!force&&root.dataset.stamp===stamp&&root.firstChild)return;
  root.dataset.stamp=stamp;
  app.showOperationGuide(key);
  const token=++renderId;
  const current=()=>token===renderId&&org===app.activeOrganization?.id&&user===app.currentUser?.id&&
    (key==='pos'?canPos(app):allowed(app,key));
  const template=templateFor(cfg.sectors,key);
  root.innerHTML=`<div class="industry">
    <div class="industry-line ops-header"><h2>${industries[cfg.sectors[0]].title}</h2>
      <button type="button" class="btn btn-secondary" data-refresh>${icon('refresh-cw')}Actualizar</button></div>
    <div class="ops-nav" role="group" aria-label="Módulos activos">${keys.map(k=>
      `<button class="btn btn-secondary" type="button" data-module="${k}" aria-pressed="${k===key}">${icon(tabInfo[k].icon)}${tabInfo[k].title}</button>`).join('')}</div>
    <p role="status">Cargando registros…</p>
    <div class="ops-body"></div></div>`;
  refreshIcons();
  const status=root.querySelector('[role=status]'),body=root.querySelector('.ops-body');
  root.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||!current())return;
    if(button.hasAttribute('data-clients'))return app.setView('clients');
    if(button.dataset.module||button.hasAttribute('data-refresh')){
      if(body.dataset.cart==='filled'&&!confirm('¿Descartar el carrito actual?'))return;
      selected=button.dataset.module||key;
      renderOperations(app,true);
      root.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
  };
  try{
    if(key==='pos')return await renderPos(app,body,status,current,write);
    const data=await readOperations(app,org,key);
    if(!current())return;
    const jobs=Boolean(data.jobs);
    app.showOperationGuide(key,{jobs:data.jobs,items:data.items});
    data.items?.sort((a,b)=>a.name.localeCompare(b.name,'es'));
    const form=write?(jobs?jobForm(app,key,template,data.jobs):inventoryForm(app,key,template,data.items)):'';
    const history=jobs?jobRows(app,key,data.jobs):inventoryRows(app,key,data.items,data.moves);
    body.innerHTML=`${form?`<section>${form}</section>`:''}<section>${history}</section>`;
    status.textContent=feedback||(!write?'Solo lectura':'');
    bindFilters(body,filters);
    if(key==='agenda')mountSchedule(app,body,data.jobs,filters);
    const search=body.querySelector('[data-stock-search]');
    if(search)search.oninput=body.querySelector('[data-alert]').onchange=body.querySelector('[data-depot]').onchange=()=>{
      const rows=[...body.querySelectorAll('[data-product]')];
      const text=search.value.trim().toLocaleLowerCase('es');
      const depot=body.querySelector('[data-depot]').value,flag=body.querySelector('[data-alert]').value;
      rows.forEach((row,index)=>{
        const item=data.items[index];
        const match=!flag||(flag==='low'?item.units<=item.minimum:item.units>0&&expiry(app,item)===flag);
        row.hidden=!match||Boolean(depot&&depot!==depotOf(item))||!row.textContent.toLocaleLowerCase('es').includes(text);
      });
      body.querySelector('[data-stock-empty]').hidden=rows.some(row=>!row.hidden);
    };
    if(feedback){status.tabIndex=-1;status.focus();status.scrollIntoView({block:'nearest'})}
    const sale=body.querySelector('output');
    if(sale){
      const form=sale.closest('form');
      form.oninput=()=>{
        const price=Number(form.elements.unit_price.value),units=Number(form.elements.units.value);
        sale.textContent=`Total ${app.activeOrganization.default_currency} · ${app.format.money(price*units,app.activeOrganization.default_currency)}`;
      };
      form.oninput();
    }
    async function save(action,success,keepFilters=false){
      if(!current()||body.inert)return;
      body.inert=true;
      status.textContent='Guardando…';
      try{
        await action();
        if(current())await renderOperations(app,true,success,keepFilters?{
          date:body.querySelector('[data-job-date]')?.value,search:body.querySelector('[data-job-search]')?.value,
          professional:body.querySelector('[data-professional]')?.value,week:body.querySelector('[data-calendar]')?.dataset.week
        }:undefined);
      }catch(error){
        if(current()){
          body.inert=false;
          status.textContent=operationError(error);
          status.scrollIntoView({block:'nearest'});
        }
      }
    }
    for(const form of body.querySelectorAll('form')){
      const id=crypto.randomUUID();
      const f=form.elements;
      if(key==='stock'&&f.kind){
        const update=()=>{
          const count=f.kind.value==='count',transfer=f.kind.value==='transfer';
          const balance=Number(f.item_id.selectedOptions[0].dataset.balance);
          f.expected.value=balance;
          f.note.disabled=f.note.parentElement.hidden=!count&&!transfer;
          f.destination.disabled=f.destination.parentElement.hidden=!transfer;
          form.querySelector('[data-units]').textContent=count?'Unidades contadas':'Unidades';
          f.units.min=count?0:1;
          f.units.max=transfer?Math.min(balance,1000000):count?Math.min(2147483647,balance+1000000):1000000;
          const delta=Number(f.units.value)-balance;
          form.querySelector('[data-delta]').textContent=count?'Saldo actual '+balance+' · Diferencia '+(delta>0?'+':'')+delta:
            transfer?'Se registrarán una salida y una entrada por la misma cantidad.':'';
        };
        form.oninput=update;
        f.kind.onchange=f.item_id.onchange=()=>{
          if(f.kind.value==='count')f.units.value=f.item_id.selectedOptions[0].dataset.balance;
          else f.units.value=1;
          update();
        };
        update();
      }
      form.onsubmit=event=>{
        event.preventDefault();
        if(f.kind?.value==='count'&&!confirm('¿Ajustar el saldo de '+f.expected.value+' a '+f.units.value+' unidades?'))return;
        if(f.kind?.value==='transfer'&&!confirm('¿Trasladar '+f.units.value+' unidades a '+f.destination.value+'?'))return;
        const message={job:key==='agenda'?'Turno reservado.':'Orden creada.',item:'Producto creado. Registrá una entrada para sumar existencias.',
          movement:key==='sales'?'Venta registrada y stock actualizado.':'Movimiento registrado.'}[form.dataset.form];
        save(()=>addOperation(app,org,key,id,form,data.jobs),form.dataset.edit?'Turno reprogramado.':form.dataset.form==='block'?'Bloqueo guardado.':message);
      };
    }
    if(openOrder&&key==='orders'&&app.activeView==='operations'){
      const job=data.jobs.find(j=>j.id===openOrder);
      const source=Array.from(body.querySelectorAll('[data-job]')).find(el=>el.dataset.job===openOrder);
      if(job&&source)showOrderLog(app,job,root,source.querySelector('[data-order-log]'));
    }
    if(key==='stock'&&data.items.length)mountDepots(app,body,data,save,write);
    body.onclick=event=>{
      if(!current())return;
      const appointment=event.target.closest('[data-appointment]');
      if(appointment){
        const row=data.jobs.find(j=>j.id===appointment.closest('[data-job]').dataset.job);
        if(row)openRecord(app,appointment,'agenda',row,row.title+' · '+app.format.fmtDateTime(row.starts_at));
        return;
      }
      const move=event.target.closest('[data-movement]');
      if(move){
        const row=data.moves.find(m=>m.id===move.dataset.movement);
        const item=data.items.find(i=>i.id===row?.item_id);
        if(row)openRecord(app,move,row.kind==='sale'?'sales':'stock',row,
          [item?.name,item?.lot,row.units+' u.',app.format.fmtDateTime(row.created_at)].filter(Boolean).join(' · '));
        return;
      }
      const log=event.target.closest('[data-order-log]');
      if(log&&key==='orders'&&current()){
        const job=data.jobs.find(row=>row.id===log.closest('[data-job]').dataset.job);
        if(job)showOrderLog(app,job,root,log);
        return;
      }
      const invoice=event.target.closest('[data-job-invoice]');
      if(invoice&&current()){
        const job=data.jobs.find(row=>row.id===invoice.closest('[data-job]').dataset.job);
        if(job?.organization_id===org&&job.status==='done'&&!job.blocked&&!job.missed)app.prepareInvoice(job.client_id);
        return;
      }
      const reorder=event.target.closest('[data-reorder]');
      if(reorder&&current())return app.setView('purchases',{item:reorder.dataset.reorder});
      const button=event.target.closest('[data-step]');
      if(!button)return;
      const job=data.jobs.find(row=>row.id===button.closest('[data-job]').dataset.job);
      const next=button.dataset.step;
      if(next==='missed'&&!window.confirm('¿Marcar que no asistió y liberar el horario?'))return;
      if(next==='cancelled'&&!window.confirm('¿Cancelar este registro? La cancelación quedará en el historial.'))return;
      save(()=>stepJob(app,org,job,next),'Estado actualizado.',true);
    };
  }catch(error){
    if(current())status.textContent=operationError(error);
  }
}

import {baseApps,baseIds,companyFields,suggestedPauses} from './module-store.js?v=20261214r';
import { industries, modules, moduleIds, recommend, suggestions, healthSectors, templateFor } from './industries.js';

const options = Object.values(industries).sort((a,b)=>a.title.localeCompare(b.title,'es'));
function listOptions(exclude, value) {
  return options.filter(row=>!exclude.includes(row.id)).map(row=>
    `<option value="${row.id}" ${row.id===value?'selected':''}>${row.title}</option>`).join('');
}
const catalog={
  ...modules,...baseApps,
  clients:{title:'Clientes',icon:'contact',description:'Directorio compartido con el resto de los módulos.'},
  pos:{title:'Punto de venta',icon:'store',description:'Abrí la caja y cobrá ventas en el mostrador.',requires:'sales'},
  purchases:{title:'Compras',icon:'shopping-cart',description:'Compará ofertas y controlá entregas y facturas.'}
};
const fields={
  ...companyFields,
  agenda:[['agenda_minutes','Duración del turno (min)',30,5,720],
    ['agenda_days','Días de atención','7',{'5':'Lunes a viernes','6':'Lunes a sábado','7':'Todos los días'}],
    ['agenda_open','Hora de inicio',0,0,23],['agenda_close','Hora de cierre',24,1,24],
    ['agenda_people','Profesionales separados por coma (vacío permite texto libre)','',0,1600],
    ['agenda_rooms','Recursos separados por coma (vacío permite texto libre)','',0,1600]],
  orders:[['orders_minutes','Duración estimada (min)',60,5,720],
    ['order_review','Aprobación del cliente','optional',{optional:'Por orden',required:'Obligatoria desde el portal'}]],
  stock:[['stock_depot','Depósito inicial','Principal',1,60],['stock_minimum','Mínimo por producto',0,0,1000000]],
  sales:[['sales_quantity','Unidades por venta',1,1,1000000]],
  pos:[['pos_register','Nombre de caja','Mostrador',1,50]],
  purchases:[['purchase_days','Plazo de entrega (días)',0,0,365],['purchase_offers','Ofertas mínimas para aprobar',1,1,5]]
};
const names = keys=>keys.map(key=>catalog[key].title).join(', ');
const fieldNotes={
  contact_city:'Se propone al crear un cliente o una oportunidad. Podés editarla en cada ficha.',
  meeting_minutes:'Reserva inicial del calendario, en minutos.',
  task_priority:'Prioridad propuesta al crear una tarea. Las tareas existentes conservan la suya.',
  project_priority:'Orden de atención sugerido para los proyectos nuevos.',
  margin_goal:'Porcentaje de la venta que esperás conservar después de los costos. No modifica los precios.',
  ticket_priority:'Urgencia sugerida al abrir un ticket.',
  usage_notice:'Umbral de aviso. Con 80 % en una bolsa de 10 h, se avisa desde las 8 h consumidas.',
  document_category:'Clasificación que se ofrece al subir un documento.',
  mail_signature:'Se agrega al preparar un borrador. No envía ningún correo.',
  payment_days:'Días entre emisión y vencimiento. Dejalo vacío para elegir la fecha manualmente.',
  renewal_notice:'Cantidad de días de anticipación para destacar un abono próximo a renovarse.',
  report_limit:'Cantidad máxima de rubros en el gráfico. El resto de los registros se conserva.',
  agenda_minutes:'Tiempo reservado por defecto para una cita, en minutos.',
  agenda_days:'Días habituales en los que se aceptan reservas.',
  agenda_open:'Inicio de atención en hora local. Por ejemplo, 9 significa 09:00.',
  agenda_close:'Fin del horario de atención. El valor 24 indica el final del día.',
  agenda_people:'Armá la lista de profesionales disponibles para asignar turnos.',
  agenda_rooms:'Incluí consultorios, cabinas o equipos que no pueden reservarse dos veces.',
  orders_minutes:'Estimación inicial de trabajo por orden, en minutos.',
  order_review:'Define cuándo debe intervenir el cliente antes de continuar.',
  stock_depot:'Lugar sugerido para el ingreso de mercadería.',
  stock_minimum:'Unidades que disparan la alerta de reposición al llegar al mínimo.',
  sales_quantity:'Cantidad de unidades que se propone al agregar una venta.',
  pos_register:'Identifica el puesto de cobro del turno.',
  purchase_days:'Días previstos desde el pedido hasta la recepción.',
  purchase_offers:'Cotizaciones requeridas antes de aprobar una compra.'
};
const icon = name=>`<i data-lucide="${name}" aria-hidden="true"></i>`;

export function mountIndustrySettings(app,root) {
  const saved=app.data.industry;
  if(!saved || saved.organization_id!==app.activeOrganization.id) {
    root.innerHTML='<p role="alert">No se pudo cargar el perfil de la empresa. Verificá la actualización de la base de datos y volvé a intentarlo.</p>';
    return;
  }
  const owner=app.currentUser.id;
  const stamp=[owner,saved.organization_id,saved.revision].join('/');
  if(root.querySelector('#industryForm')?.dataset.stamp===stamp)return;
  let sectors=[...saved.sectors], enabled=[...saved.modules];
  const defaults=Object.fromEntries(Object.values(fields).flat().map(([key,,value])=>[key,saved[key]??value]));
  const initial={...defaults,purchases_enabled:saved.purchases_enabled??true,pos_enabled:saved.pos_enabled??true};
  const prefs={...initial};
  const open=new Set();
  const paused=new Set(saved.paused_modules||[]);
  const excluded=new Set(saved.excluded_modules||[]);
  const standard=['clients',...baseIds],ops=[...moduleIds,'pos','purchases'];
  let group='operations';
  const normalize=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const activeBase=()=>baseIds.filter(k=>!paused.has(k)&&!excluded.has(k));
  const installed=(keys,state)=>[...keys,...(keys.includes('sales')&&state.pos_enabled?['pos']:[]),
    ...(state.purchases_enabled?['purchases']:[])];
  const previous=[...installed(saved.modules,initial),...activeBase()];
  function inputField([key,title,initial,min,max]){
    if(typeof min==='object')return `<label>${title}<select name="${key}">${Object.entries(min).map(([v,t])=>
      `<option value="${v}" ${v===prefs[key]?'selected':''}>${t}</option>`).join('')}</select></label>`;
    const numeric=typeof initial==='number'||initial===null;
    const required=initial!==null&&(numeric||min>0);
    return `<label>${title}<input ${required?'required':''} name="${key}" value="${app.format.esc(String(prefs[key]??''))}"
      ${numeric?`type="number" min="${min}" max="${max}"`:`maxlength="${max}" ${required?'pattern=".*\\S.*"':''}`}></label>`;
  }
  root.innerHTML=`<form id="industryForm" class="industry" data-stamp="${app.format.esc(stamp)}">
    <div class="industry-layout">
      <section>
        <h3>¿A qué se dedica ${app.format.esc(app.activeOrganization.name)}?</h3>
        <p>Combiná hasta cuatro actividades. La principal define los accesos de Inicio y cada actividad suma sugerencias.</p>
        <div class="industry-fields">
          <label>Rubro principal<select name="sector"></select></label>
          <label>Sumar otra actividad<select name="extra"></select></label>
        </div>
        <div class="industry-tags"></div>
        <div class="industry-line"><h3>Tienda de módulos</h3>
          <button type="button" class="btn btn-secondary" data-recommend>Usar sugeridos</button></div>
        <p>Marcá los módulos que querés usar. Abrí Configurar para ajustar los valores iniciales de cada uno.</p>
        <div class="store-toolbar">
          <div class="store-groups" aria-label="Sección de la tienda">
            <button type="button" data-group="operations">Operación</button>
            <button type="button" data-group="business">Gestión</button>
          </div>
          <input type="search" placeholder="Buscar en toda la tienda" aria-label="Buscar módulos" data-find-module>
        </div>
        <p data-store-count aria-live="polite"></p>
        <div class="industry-options"></div>
        <p>Clientes, Inicio y los controles de acceso son comunes. Configuración y Equipo se muestran según el rol.</p>
      </section>
      <aside class="industry-preview" aria-label="Vista previa">
        <h3>Así quedará tu empresa</h3>
        <div data-preview aria-live="polite"></div>
        <button type="submit" class="btn btn-primary">${icon('check')}Aplicar configuración</button>
        <p role="status"></p>
      </aside>
    </div></form>`;
  const form=root.querySelector('#industryForm');
  const primary=form.elements.sector, extra=form.elements.extra;
  const submit=form.querySelector('[type=submit]');
  const message=form.querySelector('[role=status]');
  function preview(){
    const active=[...installed(enabled,prefs),...activeBase()];
    const changes=active.filter(key=>!previous.includes(key));
    const removed=previous.filter(key=>!active.includes(key));
    const changed=Object.keys(prefs).filter(key=>prefs[key]!==initial[key]);
    const medical=sectors.some(id=>healthSectors.includes(id));
    const template=templateFor(sectors,'agenda');
    form.querySelector('[data-preview]').innerHTML=`
      <strong>${sectors.map(id=>industries[id].title).join(' + ') || 'Elegí un rubro'}</strong>
      <p>${active.length} de ${ops.length+baseIds.length} módulos opcionales activos. Cada integrante conserva sus permisos.</p>
      ${enabled.includes('agenda')?`<p>${icon('calendar-clock')} ${template.example} · ${template.resource}</p>`:''}
      ${enabled.includes('orders')?`<p>${icon('clipboard-list')} ${templateFor(sectors,'orders').example} · Recepción a entrega</p>`:''}
      ${enabled.includes('stock')?`<p>${icon('package')} ${templateFor(sectors,'stock').variant} · Lote y mínimo</p>`:''}
      ${enabled.includes('sales')?'<p>Venta interna con descuento de stock.</p>':''}
      ${medical?'<p class="industry-note">Uso administrativo. Evitá registrar datos clínicos en la agenda.</p>':''}
      <div class="industry-diff">
        ${changes.length?`<p><b>Se activan</b> ${names(changes)}</p>`:''}
        ${removed.length?`<p><b>Se desactivan</b> ${names(removed)}. Los registros quedan guardados para cuando vuelvas a activar el módulo.</p>`:''}
        ${!removed.length&&!changes.length?`<p>Los módulos activos se mantienen.</p>`:''}
        ${changed.some(k=>k in defaults)?'<p>Se actualizarán los parámetros para nuevas operaciones.</p>':''}
      </div>`;
    submit.disabled=(!sectors.length && enabled.length>0) || (!changed.length && !changes.length && !removed.length && sectors.join()===saved.sectors.join() &&
      enabled.length===saved.modules.length && enabled.every(key=>saved.modules.includes(key)));
    message.textContent=app.mode==='demo'?'Los cambios se guardan en este navegador.':'Se aplica solo a esta empresa. No genera cargos.';
    window.lucide?.createIcons();
  }
  function drawOptions(focus){
    const suggested=suggestions(sectors);
    if(suggested.includes('sales'))suggested.push('pos');
    if(suggested.includes('stock'))suggested.push('purchases');
    const omitted=suggestedPauses(sectors);
    suggested.push(...baseIds.filter(k=>!omitted.includes(k)));
    const active=[...installed(enabled,prefs),...activeBase(),'clients'];
    const term=normalize(search.value.trim());
    const keys=term?[...ops,...standard].filter(k=>normalize(catalog[k].title+' '+catalog[k].description).includes(term)):
      group==='operations'?ops:standard;
    form.querySelectorAll('[data-group]').forEach(button=>button.setAttribute('aria-pressed',String(!term&&group===button.dataset.group)));
    form.querySelector('[data-store-count]').textContent=keys.length?
      `${keys.filter(k=>active.includes(k)).length} de ${keys.length} activos en esta vista · Plan ${({pilot:'Piloto',base:'Base',services:'Servicios',retail:'Comercio',complete:'Integral'})[saved.plan_code]||'Piloto'}`:
      'No hay coincidencias. Probá con otro nombre.';
    form.querySelector('.industry-options').innerHTML=keys.map(key=>{
      const item=catalog[key];
      const included=standard.includes(key)?!excluded.has(key):key==='purchases'||(key==='pos'?['sales','stock'].every(k=>saved.included.includes(k)):
        saved.included.includes(key)&&(!item.requires||saved.included.includes(item.requires)));
      const dependent=active.find(k=>catalog[k]?.requires===key && k!=='pos');
      const missing=item.requires&&key!=='sales'&&!active.includes(item.requires);
      const locked=dependent||missing||key==='clients';
      const note=!included?'Fuera del plan':key==='clients'?'Directorio común':dependent?'Necesario para '+catalog[dependent].title:
        missing?'Activá '+catalog[item.requires].title+' primero':suggested.includes(key)?'Sugerido para tu rubro':'Opcional';
      const checked=active.includes(key);
      return `<article class="module-tile" data-module-card="${key}">
        <label class="industry-option">
          ${icon(item.icon)}<span><b>${item.title}</b><small>${note}</small></span>
          <input type="checkbox" value="${key}" aria-label="${item.title}" ${checked?'checked':''} ${!included||locked?'disabled':''}>
          <span>${item.description}</span></label>
        <div class="module-footer"><small>${checked?'Activo':included?'Inactivo':'No incluido'}</small>
        ${included?`<button type="button" data-config="${key}" aria-label="Configurar ${item.title}" aria-controls="settings-${key}" aria-expanded="${open.has(key)}">${icon('sliders-horizontal')}Configurar</button>`:''}</div>
        ${included?`<div class="module-fields" id="settings-${key}" ${open.has(key)?'':'hidden'}>
          ${(fields[key]||[]).map(field=>inputField(field)+(fieldNotes[field[0]]?
            `<details class="field-note"><summary>¿Cómo se usa?</summary>${fieldNotes[field[0]]}</details>`:'')).join('')}
          ${key==='reports'&&checked&&app.currentMembership.role==='owner'?'<button type="button" class="btn btn-secondary" data-report-rules>Reglas de informes ↗</button>':''}
          ${item.tab?`<button type="button" class="btn btn-secondary" data-settings-link="${item.tab}">${({commercial:'Plantillas y condiciones',staff:'Puestos y jornadas',integrations:'Conexión de agentes'})[item.tab]} ↗</button>`:''}
          ${key==='purchases'&&saved.purchases_enabled!==false?'<button type="button" class="btn btn-secondary" data-limits>Límites de aprobación ↗</button>':''}
        </div>`:''}</article>`;
    }).join('');
    preview();
    if(focus)form.querySelector(`input[value="${focus}"]`)?.focus({preventScroll:true});
  }
  function drawSectors(){
    primary.innerHTML='<option value="" disabled>Elegí una actividad</option>'+listOptions(sectors.slice(1),sectors[0]);
    primary.value=sectors[0]||'';
    extra.innerHTML=`<option value="">${sectors.length>=4?'Máximo alcanzado':'Actividad complementaria'}</option>`+listOptions(sectors);
    extra.disabled=!sectors.length||sectors.length>=4;
    form.querySelector('.industry-tags').innerHTML=sectors.slice(1).map(id=>
      `<button type="button" data-remove="${id}" aria-label="Quitar ${industries[id].title}">${industries[id].title} ${icon('x')}</button>`).join('');
    drawOptions();
  }
  function changeSectors(next){
    if(!valid()){primary.value=sectors[0]||'';extra.value='';return}
    enabled=recommend({...saved,sectors,modules:enabled},next);
    sectors=next;
    drawSectors();
  }
  primary.onchange=()=>changeSectors([primary.value,...sectors.slice(1)]);
  extra.onchange=()=>{if(extra.value)changeSectors([...sectors,extra.value]);if(extra.disabled)primary.focus()};
  form.querySelector('.industry-tags').onclick=event=>{
    const button=event.target.closest('button');
    if(button){changeSectors(sectors.filter(id=>id!==button.dataset.remove));extra.focus()}
  };
  form.querySelector('[data-recommend]').onclick=()=>{
    if(!valid())return;
    enabled=recommend({...saved,sectors:[],modules:[]},sectors);
    prefs.purchases_enabled=suggestions(sectors).includes('stock');
    prefs.pos_enabled=enabled.includes('sales');
    const omitted=new Set([...suggestedPauses(sectors),...excluded]);
    paused.clear();
    for(const key of baseIds)if(omitted.has(key)||omitted.has(catalog[key].requires))paused.add(key);
    drawOptions();
  };
  const grid=form.querySelector('.industry-options');
  const search=form.querySelector('[data-find-module]');
  const valid=()=>form.reportValidity();
  form.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{
    if(!valid())return;
    group=b.dataset.group;search.value='';drawOptions();
  });
  search.oninput=()=>{if(valid())drawOptions()};
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  grid.onclick=event=>{
    const link=event.target.closest('[data-settings-link]');
    if(link){
      const tab=document.querySelector('[data-settings-tab="'+link.dataset.settingsLink+'"]');
      if(!submit.disabled)message.textContent='Aplicá los cambios antes de abrir otra sección.';
      else if(tab&&!tab.hidden)tab.click();
      else message.textContent='Primero activá el módulo y revisá tus permisos.';
      return;
    }
    if(event.target.closest('[data-report-rules]')){
      if(submit.disabled)app.setView('reports');
      else message.textContent='Aplicá los cambios antes de editar reglas.';
      return;
    }
    if(event.target.closest('[data-limits]')){
      if(submit.disabled)app.setView('purchases',{limits:true});
      else message.textContent='Aplicá los cambios antes de editar los límites.';
      return;
    }
    const button=event.target.closest('[data-config]');
    if(!button)return;
    const key=button.dataset.config;
    if(open.has(key))open.delete(key);else open.add(key);
    button.setAttribute('aria-expanded',String(open.has(key)));
    form.querySelector('#settings-'+key).hidden=!open.has(key);
  };
  grid.oninput=event=>{
    const input=event.target;
    if(!Object.hasOwn(defaults,input.name))return;
    prefs[input.name]=input.type==='number'?(input.value!==''?input.valueAsNumber:null):input.value.trim();
    preview();
  };
  grid.addEventListener('invalid',event=>{
    const card=event.target.closest('[data-module-card]');
    const button=card?.querySelector('[data-config]');
    if(button?.getAttribute('aria-expanded')==='false')button.click();
  },true);
  grid.onchange=event=>{
    const input=event.target;
    if(input.type!=='checkbox')return;
    if(!valid()){input.checked=!input.checked;return}
    if(baseIds.includes(input.value)){
      if(input.checked)paused.delete(input.value);else paused.add(input.value);
      drawOptions(input.value);
      return;
    }
    if(input.value==='pos'||input.value==='purchases'){
      prefs[input.value+'_enabled']=input.checked;
      drawOptions(input.value);
      return;
    }
    enabled=input.checked?[...enabled,input.value]:enabled.filter(key=>key!==input.value);
    if(input.checked && modules[input.value].requires)enabled=[...new Set([...enabled,modules[input.value].requires])];
    drawOptions(input.value);
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled||app.currentMembership.role!=='owner'||app.activeOrganization.id!==saved.organization_id)return;
    if(prefs.agenda_open>=prefs.agenda_close){message.textContent='En Agenda, el cierre debe ser posterior al inicio.';return}
    for(const field of ['agenda_people','agenda_rooms']){
      if(!prefs[field])continue;
      const values=prefs[field].split(',').map(v=>v.trim().replace(/\s+/g,' '));
      if(values.some(v=>!v||v.length>64)||new Set(values.map(v=>v.toLowerCase())).size!==values.length){
        message.textContent='En Agenda, revisá los nombres duplicados, vacíos o de más de 64 caracteres.';return;
      }
      prefs[field]=values.join(', ');
    }
    const patch={...prefs,sectors,paused_modules:baseIds.filter(k=>paused.has(k)),modules:moduleIds.filter(key=>enabled.includes(key))};
    const current=()=>app.currentUser?.id===owner&&app.activeOrganization?.id===saved.organization_id;
    form.inert=true;
    message.textContent='Guardando configuración…';
    try{
      if(app.mode==='demo'){
        if((!prefs.pos_enabled||!enabled.includes('sales'))&&app.data.pos_sessions?.some(s=>s.organization_id===saved.organization_id&&!s.closed_at))throw Error('open_register');
        app.data.industry={...saved,...patch,revision:saved.revision+1};
        try{app.saveDemo()}catch(error){app.data.industry=saved;throw error}
      }else{
        const result=await app.supabase.from('industry_profiles').update(patch)
          .eq('organization_id',saved.organization_id).eq('revision',saved.revision).select().maybeSingle();
        if(!current())return;
        if(result.error)throw result.error;
        await app.reload();
        if(!result.data){app.notify('La configuración cambió. Revisá la versión actual antes de volver a guardar.');return}
      }
      if(current())app.notify('Rubros y módulos guardados');
    }catch(error){
      message.textContent=error.message==='open_register'?'Cerrá la caja antes de desactivar Ventas o Punto de venta.':'No se pudo guardar. Revisá los parámetros, la conexión y tus permisos.';
    }finally{form.inert=false}
  };
  drawSectors();
}

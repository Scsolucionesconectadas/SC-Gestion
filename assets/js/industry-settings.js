import { industries, modules, moduleIds, recommend, suggestions, healthSectors, templateFor } from './industries.js';

const options = Object.values(industries).sort((a,b)=>a.title.localeCompare(b.title,'es'));
function listOptions(exclude, value) {
  return options.filter(row=>!exclude.includes(row.id)).map(row=>
    `<option value="${row.id}" ${row.id===value?'selected':''}>${row.title}</option>`).join('');
}
const catalog={
  ...modules,
  pos:{title:'Punto de venta',icon:'store',description:'Abrí la caja y cobrá ventas en el mostrador.',requires:'sales'},
  purchases:{title:'Compras',icon:'shopping-cart',description:'Compará ofertas y controlá entregas y facturas.'}
};
const fields={
  agenda:[['agenda_minutes','Duración del turno (min)',30,5,720]],
  orders:[['orders_minutes','Duración estimada (min)',60,5,720]],
  stock:[['stock_depot','Depósito inicial','Principal',1,60],['stock_minimum','Mínimo por producto',0,0,1000000]],
  sales:[['sales_quantity','Unidades por venta',1,1,1000000]],
  pos:[['pos_register','Nombre de caja','Mostrador',1,50]],
  purchases:[['purchase_days','Plazo de entrega (días)',0,0,365],['purchase_offers','Ofertas mínimas para aprobar',1,1,5]]
};
const names = keys=>keys.map(key=>catalog[key].title).join(', ');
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
  const installed=(keys,state)=>[...keys,...(keys.includes('sales')&&state.pos_enabled?['pos']:[]),
    ...(state.purchases_enabled?['purchases']:[])];
  const previous=installed(saved.modules,initial);
  const inputField=([key,title,initial,min,max])=>`<label>${title}<input required name="${key}" value="${app.format.esc(String(prefs[key]))}"
    ${typeof initial==='number'?`type="number" min="${min}" max="${max}"`:`maxlength="${max}" pattern=".*\\S.*"`}></label>`;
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
        <div class="industry-options"></div>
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
    const active=installed(enabled,prefs);
    const changes=active.filter(key=>!previous.includes(key));
    const removed=previous.filter(key=>!active.includes(key));
    const changed=Object.keys(prefs).filter(key=>prefs[key]!==initial[key]);
    const medical=sectors.some(id=>healthSectors.includes(id));
    const template=templateFor(sectors,'agenda');
    form.querySelector('[data-preview]').innerHTML=`
      <strong>${sectors.map(id=>industries[id].title).join(' + ') || 'Elegí un rubro'}</strong>
      <p>${active.length} de ${Object.keys(catalog).length} módulos de la tienda activos. Cada integrante conserva sus permisos.</p>
      ${enabled.includes('agenda')?`<p>${icon('calendar-clock')} ${template.example} · ${template.resource}</p>`:''}
      ${enabled.includes('orders')?`<p>${icon('clipboard-list')} ${templateFor(sectors,'orders').example} · Recepción a entrega</p>`:''}
      ${enabled.includes('stock')?`<p>${icon('package')} ${templateFor(sectors,'stock').variant} · Lote y mínimo</p>`:''}
      ${enabled.includes('sales')?'<p>Venta interna con descuento de stock.</p>':''}
      ${medical?'<p class="industry-note">Uso administrativo. Evitá registrar datos clínicos en la agenda.</p>':''}
      <div class="industry-diff">
        ${changes.length?`<p><b>Se activan</b> ${names(changes)}</p>`:''}
        ${removed.length?`<p><b>Se desactivan</b> ${names(removed)}. Los registros quedan guardados para cuando vuelvas a activar el módulo.</p>`:''}
        ${!removed.length&&!changes.length?`<p>${active.length?names(active):'Sin módulos adicionales'}</p>`:''}
        ${changed.some(k=>k in defaults)?'<p>Se actualizarán los parámetros para nuevas operaciones.</p>':''}
      </div>`;
    submit.disabled=(!sectors.length && enabled.length>0) || (!changed.length && sectors.join()===saved.sectors.join() &&
      enabled.length===saved.modules.length && enabled.every(key=>saved.modules.includes(key)));
    message.textContent=app.mode==='demo'?'Los cambios se guardan en este navegador.':'Se aplica solo a esta empresa. No genera cargos.';
    window.lucide?.createIcons();
  }
  function drawOptions(focus){
    const suggested=suggestions(sectors);
    if(suggested.includes('sales'))suggested.push('pos');
    if(suggested.includes('stock'))suggested.push('purchases');
    const active=installed(enabled,prefs);
    form.querySelector('.industry-options').innerHTML=Object.entries(catalog).map(([key,item])=>{
      const included=key==='purchases'||(key==='pos'?['sales','stock'].every(k=>saved.included.includes(k)):
        saved.included.includes(key)&&(!item.requires||saved.included.includes(item.requires)));
      const locked=key==='stock'&&enabled.includes('sales');
      const needsSales=key==='pos'&&!enabled.includes('sales');
      const note=!included?'Fuera del plan':locked?'Necesario para Ventas':needsSales?'Activá Ventas primero':
        suggested.includes(key)?'Sugerido para tu rubro':'Opcional';
      const checked=active.includes(key);
      return `<article class="module-tile" data-module-card="${key}">
        <label class="industry-option">
          ${icon(item.icon)}<span><b>${item.title}</b><small>${note}</small></span>
          <input type="checkbox" value="${key}" aria-label="${item.title}" ${checked?'checked':''} ${!included||locked||needsSales?'disabled':''}>
          <span>${item.description}</span></label>
        <div class="module-footer"><small>${checked?'Activo':included?'Inactivo':'No incluido'}</small>
        ${included?`<button type="button" data-config="${key}" aria-label="Configurar ${item.title}" aria-controls="settings-${key}" aria-expanded="${open.has(key)}">${icon('sliders-horizontal')}Configurar</button>`:''}</div>
        ${included?`<div class="module-fields" id="settings-${key}" ${open.has(key)?'':'hidden'}>
          ${fields[key].map(inputField).join('')}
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
    enabled=recommend({...saved,sectors:[],modules:[]},sectors);
    prefs.purchases_enabled=suggestions(sectors).includes('stock');
    prefs.pos_enabled=enabled.includes('sales');
    drawOptions();
  };
  const grid=form.querySelector('.industry-options');
  grid.onclick=event=>{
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
    prefs[input.name]=input.type==='number'&&input.value!==''?input.valueAsNumber:input.value.trim();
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
    const patch={...prefs,sectors,modules:moduleIds.filter(key=>enabled.includes(key))};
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

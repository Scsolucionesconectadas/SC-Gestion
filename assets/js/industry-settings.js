import { industries, modules, moduleIds, recommend, suggestions, healthSectors, templateFor } from './industries.js';

const options = Object.values(industries).sort((a,b)=>a.title.localeCompare(b.title,'es'));
function listOptions(exclude, value) {
  return options.filter(row=>!exclude.includes(row.id)).map(row=>
    `<option value="${row.id}" ${row.id===value?'selected':''}>${row.title}</option>`).join('');
}
const names = keys=>keys.map(key=>modules[key].title).join(', ');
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
  root.innerHTML=`<form id="industryForm" class="industry" data-stamp="${app.format.esc(stamp)}">
    <div class="industry-layout">
      <section>
        <h3>¿A qué se dedica ${app.format.esc(app.activeOrganization.name)}?</h3>
        <p>Combiná hasta cuatro actividades. La principal define los accesos de Inicio y cada actividad suma sugerencias.</p>
        <div class="industry-fields">
          <label>Rubro principal<select name="sector" required></select></label>
          <label>Sumar otra actividad<select name="extra"></select></label>
        </div>
        <div class="industry-tags"></div>
        <div class="industry-line"><h3>Módulos adicionales</h3>
          <button type="button" class="btn btn-secondary" data-recommend>Usar sugeridos</button></div>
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
    const changes=enabled.filter(key=>!saved.modules.includes(key));
    const removed=saved.modules.filter(key=>!enabled.includes(key));
    const medical=sectors.some(id=>healthSectors.includes(id));
    const template=templateFor(sectors,'agenda');
    form.querySelector('[data-preview]').innerHTML=`
      <strong>${sectors.map(id=>industries[id].title).join(' + ') || 'Elegí un rubro'}</strong>
      <p>Los módulos actuales del ERP se conservan. Cada integrante mantiene sus permisos.</p>
      ${enabled.includes('agenda')?`<p>${icon('calendar-clock')} ${template.example} · ${template.resource}</p>`:''}
      ${enabled.includes('orders')?`<p>${icon('clipboard-list')} ${templateFor(sectors,'orders').example} · Recepción a entrega</p>`:''}
      ${enabled.includes('stock')?`<p>${icon('package')} ${templateFor(sectors,'stock').variant} · Lote y mínimo</p>`:''}
      ${enabled.includes('sales')?'<p>Venta interna con descuento de stock.</p>':''}
      ${medical?'<p class="industry-note">Uso administrativo. Evitá registrar datos clínicos en la agenda.</p>':''}
      <div class="industry-diff">
        ${changes.length?`<p><b>Se activan</b> ${names(changes)}</p>`:''}
        ${removed.length?`<p><b>Se desactivan</b> ${names(removed)}. Los registros quedan guardados para cuando vuelvas a activar el módulo.</p>`:''}
        ${!removed.length&&!changes.length?`<p>${enabled.length?names(enabled):'Sin módulos adicionales'}</p>`:''}
      </div>`;
    submit.disabled=!sectors.length || (sectors.join()===saved.sectors.join() &&
      enabled.length===saved.modules.length && enabled.every(key=>saved.modules.includes(key)));
    message.textContent=app.mode==='demo'?'Los cambios se guardan en este navegador.':'Se aplica solo a esta empresa. No genera cargos.';
    window.lucide?.createIcons();
  }
  function drawOptions(focus){
    const suggested=suggestions(sectors);
    form.querySelector('.industry-options').innerHTML=moduleIds.map(key=>{
      const item=modules[key];
      const included=saved.included.includes(key) && (!item.requires||saved.included.includes(item.requires));
      const locked=key==='stock'&&enabled.includes('sales');
      const note=!included?'Fuera del plan':locked?'Necesario para Ventas':suggested.includes(key)?'Sugerido':key==='sales'?'Incluye inventario':'Opcional';
      return `<label class="industry-option">
        ${icon(item.icon)}<span><b>${item.title}</b><small>${note}</small></span>
        <input type="checkbox" value="${key}" aria-label="${item.title}" ${enabled.includes(key)?'checked':''} ${!included||locked?'disabled':''}>
        <span>${item.description}</span></label>`;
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
    drawOptions();
  };
  form.querySelector('.industry-options').onchange=event=>{
    const input=event.target;
    enabled=input.checked?[...enabled,input.value]:enabled.filter(key=>key!==input.value);
    if(input.checked && modules[input.value].requires)enabled=[...new Set([...enabled,modules[input.value].requires])];
    drawOptions(input.value);
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled||app.currentMembership.role!=='owner'||app.activeOrganization.id!==saved.organization_id)return;
    const patch={sectors,modules:moduleIds.filter(key=>enabled.includes(key))};
    const current=()=>app.currentUser?.id===owner&&app.activeOrganization?.id===saved.organization_id;
    form.inert=true;
    message.textContent='Guardando configuración…';
    try{
      if(app.mode==='demo'){
        app.data.industry={...saved,...patch,revision:saved.revision+1};
        app.saveDemo();
      }else{
        const result=await app.supabase.from('industry_profiles').update(patch)
          .eq('organization_id',saved.organization_id).eq('revision',saved.revision).select().maybeSingle();
        if(!current())return;
        if(result.error)throw result.error;
        await app.reload();
        if(!result.data){app.notify('La configuración cambió. Revisá la versión actual antes de volver a guardar.');return}
      }
      if(current())app.notify('Rubros y módulos guardados');
    }catch{
      message.textContent='No se pudo guardar. Revisá la conexión y tus permisos.';
    }finally{form.inert=false}
  };
  drawSectors();
}

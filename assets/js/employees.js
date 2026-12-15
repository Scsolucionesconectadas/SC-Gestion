import {reviewQueue} from './review-queue.js';
import {openRecord} from './record-dialog.js?v=20261214zc';
import {blocksArchive,pendingRoles,validPendingLogin,canConfigureStaff,editCatalog,openRecords,staffRows,shiftLabel,trackDemoChange,openAbsences} from './people.js?v=20261214u';
import {bindPortrait,loadPortraits,removePortrait,savePortrait} from './employee-photos.js';
const root=()=>document.getElementById('employeesView');
let generation=0;
export function clearEmployees(){
  generation++;
  root().querySelector('dialog[open]')?.close();
  root().replaceChildren();
}

export function canReadEmployees(app){
  return Boolean(app.currentMembership?.active&&app.currentProfile?.active&&app.hasPermission('employees.view'));
}

export async function readEmployees(app,org){
  if(!canReadEmployees(app)||org!==app.activeOrganization.id)throw Error('access');
  if(app.mode==='demo')return (app.data.employees||[]).filter(person=>person.organization_id===org);
  const rows=[];
  for(;;){
    let query=app.supabase.from('employees').select('*').eq('organization_id',org).order('id').limit(500);
    if(rows.length)query=query.gt('id',rows.at(-1).id);
    const {data,error}=await query;
    if(error||org!==app.activeOrganization?.id||!canReadEmployees(app))throw Error('access');
    if(!data.length)return rows;
    rows.push(...data);
  }
}

async function save(app,org,record,values){
  if(!canReadEmployees(app)||!app.hasPermission('employees.write')||org!==app.activeOrganization.id)throw Error('access');
  if(app.mode==='demo'){
    const list=app.data.employees??=[];
    if(values.active===false&&blocksArchive(app,record.id))throw Error('open_coverage');
    const before=record&&{...record};
    if(record)Object.assign(record,values,{revision:record.revision+1});
    else list.push({id:crypto.randomUUID(),organization_id:org,active:true,revision:1,...values});
    const tracked=trackDemoChange(app,record||list.at(-1),before);
    try{app.saveDemo()}
    catch(error){
      if(tracked)app.data.staff_history.pop();
      if(record)list[list.indexOf(record)]=before;else list.pop();
      throw error;
    }
    return record?.id||list.at(-1).id;
  }
  const table=app.supabase.from('employees');
  const query=record?table.update(values).eq('organization_id',org).eq('id',record.id).eq('revision',record.revision):
    table.insert({organization_id:org,...values});
  const {data,error}=await query.select('id').maybeSingle();
  if(error)throw error;
  if(!data)throw Error('stale');
  return data.id;
}

// Place each employee once, one level below the deepest of their managers.
function hierarchy(active){
  const position=new Map(active.map(person=>[person.id,{person,depth:0,children:[],parents:[]}]));
  const tree=[];
  for(const node of position.values()){
    for(const id of [node.person.manager_id,node.person.co_manager_id]){
      const parent=position.get(id);
      if(!parent||node.parents.includes(parent.person))continue;
      parent.children.push(node.person);
      node.parents.push(parent.person);
    }
    node.waiting=node.parents.length;
    if(!node.waiting)tree.push(node);
  }
  for(const node of tree){
    for(const person of node.children){
      const child=position.get(person.id);
      child.depth=Math.max(child.depth,node.depth+1);
      child.waiting--;
      if(!child.waiting)tree.push(child);
    }
  }
  function descendants(id){
    const result=new Set(),stack=[...(position.get(id)?.children||[])];
    while(stack.length){
      const person=stack.pop();
      if(result.has(person.id))continue;
      result.add(person.id);
      stack.push(...position.get(person.id).children);
    }
    return result;
  }
  return {tree,position,descendants};
}

const normalized=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export async function showEmployees(app,focusId=null,archived=false,notice=''){
  clearEmployees();
  const ticket=generation,org=app.activeOrganization.id,user=app.currentUser.id;
  const live=()=>ticket===generation&&app.activeView==='employees'&&org===app.activeOrganization?.id&&user===app.currentUser?.id&&canReadEmployees(app);
  const host=root(),{esc,initials}=app.format;
  const write=app.hasPermission('employees.write');
  host.innerHTML='<p role="status">Cargando organigrama…</p>';
  let rows,catalog;
  try{[rows,catalog]=await Promise.all([readEmployees(app,org),staffRows(app,'staff_catalog',org)])}
  catch{
    if(!live())return;
    host.innerHTML='<p role="alert">No se pudo cargar el directorio de esta empresa.</p><button type="button" class="btn btn-secondary">Reintentar</button>';
    host.querySelector('button').onclick=()=>showEmployees(app);
    return;
  }
  if(!live())return;
  const photos=await loadPortraits(app,org,rows);
  if(!live())return;
  catalog.sort((a,b)=>a.label.localeCompare(b.label,'es'));
  rows.sort((a,b)=>a.full_name.localeCompare(b.full_name,'es'));
  const departments=catalog.filter(row=>row.kind==='department');
  for(const person of rows){
    const area=departments.find(row=>row.id===person.department_id);
    if(area)person.department=area.label;
  }
  const active=rows.filter(p=>p.active),areas=[...new Set(active.map(p=>p.department))].sort();
  const areaOptions=[...new Set([...areas,...departments.filter(d=>d.active!==false).map(d=>d.label)])]
    .filter(label=>!departments.some(d=>d.active===false&&d.label===label)).sort();
  const {tree,position,descendants}=hierarchy(active);
  const byId=new Map(rows.map(p=>[p.id,p]));
  const collapsed=new Set();
  let selected=byId.get(focusId),view=archived?'archive':'chart';
  const option=(value,text)=>`<option value="${esc(value)}">${esc(text)}</option>`;
  const catalogOptions=(kind,currentId)=>catalog.filter(row=>row.kind===kind&&
    (row.active!==false||row.id===currentId||currentId===undefined))
    .map(row=>option(row.id,row.label+(row.active===false?' · Archivado':''))).join('');
  const labelFor=id=>catalog.find(row=>row.id===id)?.label;
  const team=app.data.profiles.filter(profile=>profile.active&&app.data.organizationMemberships.some(m=>
    m.active&&m.user_id===profile.id&&(!m.organization_id||m.organization_id===org)));
  const account=id=>team.find(profile=>profile.id===id);
  const access=p=>p.profile_id?(account(p.profile_id)?'linked':'inactive'):write&&p.pending_username?'pending':'none';
  const username=profile=>profile.full_name+(profile.username?' · @'+profile.username:'');
  host.innerHTML=`<div class="staff">
    <div class="staff-head">
      <div><h2>Organigrama</h2><p>${esc(app.activeOrganization.name)} · ${active.length} en actividad · ${areas.length} áreas</p></div>
      <div class="sc-actions">
        <button type="button" class="btn btn-secondary" data-refresh>Actualizar</button>
        ${app.hasPermission('employees.records')?'<button type="button" class="btn btn-secondary" data-absences>Calendario de ausencias</button>':''}
        ${canConfigureStaff(app)?'<button type="button" class="btn btn-secondary" data-catalog>Estructura</button>':''}
        ${write?'<button type="button" class="btn btn-primary" data-create>+ Nuevo empleado</button>':''}
      </div>
    </div>
    <div role="status" class="staff-status">${esc(notice)}</div>
    <div data-file-queue></div>
    <div class="staff-grid">
      <section class="staff-directory" aria-label="Directorio de empleados">
        <div class="staff-filters">
          <div class="staff-switch" role="group" aria-label="Vista de empleados">
            <button type="button" data-kind="chart">Organigrama</button>
            <button type="button" data-kind="list">Listado</button>
            <button type="button" data-kind="archive">Archivo (${rows.length-active.length})</button>
          </div>
          <div class="staff-search">
            <input type="search" placeholder="Buscar nombre o puesto" aria-label="Buscar nombre o puesto">
            <select aria-label="Filtrar por área"><option value="">Todas las áreas</option>${areas.map(a=>option(a,a)).join('')}</select>
            <select aria-label="Filtrar por sucursal" data-branch><option value="">Todas las sucursales</option>${catalogOptions('branch')}</select>
            <select aria-label="Filtrar por centro de costos" data-cost><option value="">Todos los centros</option>${catalogOptions('cost_center')}</select>
            <select aria-label="Filtrar por puesto" data-position><option value="">Todos los puestos</option>${catalogOptions('position')}</select>
            <select aria-label="Filtrar por cargo" data-title><option value="">Todos los cargos</option>${catalogOptions('title')}</select>
            <select aria-label="Filtrar por cuenta" data-access><option value="">Todas las cuentas</option><option value="linked">Cuenta activa</option>
              <option value="inactive">Cuenta inactiva o no disponible</option>${write?'<option value="pending">Alta pendiente</option>':''}<option value="none">Sin vincular</option></select>
          </div>
          <div class="staff-tools"><span data-total aria-live="polite"></span>
            <button type="button" data-fold></button><button type="button" data-reset>Limpiar filtros</button></div>
        </div>
        <div class="staff-nodes"></div>
      </section>
      <section class="staff-detail" tabindex="-1" aria-label="Ficha laboral"></section>
    </div>
    <dialog class="staff-editor" aria-labelledby="staffTitle"></dialog>
  </div>`;
  const find=selector=>host.querySelector(selector);
  reviewQueue(app,find('[data-file-queue]'),true,rows);
  const search=find('input'),area=find('select'),nodes=find('.staff-nodes'),detail=find('.staff-detail'),dialog=find('dialog');
  const accountFilter=find('[data-access]'),fold=find('[data-fold]');
  const filters=[['branch','branch_id'],['cost','cost_center_id'],['position','position_id'],['title','title_id']]
    .map(([key,field])=>[find('[data-'+key+']'),field]);
  for(const [filter] of filters)filter.hidden=filter.options.length===1;
  const badge=p=>{
    const url=photos.get(p.id)||app.profileAvatarUrl(account(p.profile_id));
    return `<span class="staff-avatar" aria-hidden="true">${url?`<img src="${esc(url)}" alt="">`:esc(initials(p.full_name))}</span>`;
  };
  const go=p=>`<button type="button" class="staff-reference" data-go="${esc(p.id)}">${esc(p.full_name)}<small>${esc(p.job_title)}</small></button>`;
  function draw(){
    const query=normalized(search.value);
    const filtered=Boolean(query||area.value||accountFilter.value||filters.some(([filter])=>filter.value));
    const chart=view==='chart'&&!filtered;
    find('[data-reset]').hidden=!filtered;
    fold.hidden=!chart||!tree.some(item=>item.children.length);
    fold.textContent=collapsed.size?'Expandir equipos':'Contraer equipos';
    for(const btn of host.querySelectorAll('[data-kind]'))btn.setAttribute('aria-pressed',String(btn.dataset.kind===view));
    area.hidden=view==='archive';
    const shown=[];
    if(chart){
      const open=new Set();
      for(const {person,parents} of tree){
        if(parents.length&&!parents.some(p=>open.has(p.id)))continue;
        shown.push(person);
        if(!collapsed.has(person.id))open.add(person.id);
      }
    }else{
      for(const p of rows)if(p.active===(view!=='archive')&&(!area.value||p.department===area.value)&&
        (!accountFilter.value||access(p)===accountFilter.value)&&filters.every(([filter,field])=>!filter.value||p[field]===filter.value)&&
        normalized([p.full_name,p.job_title,labelFor(p.position_id),labelFor(p.title_id),account(p.profile_id)?.username,write?p.pending_username:''].join(' ')).includes(query))shown.push(p);
    }
    find('[data-total]').textContent=shown.length+' de '+(view==='archive'?rows.length-active.length:active.length)+' fichas';
    if(!shown.includes(selected))selected=shown[0];
    const empty=!rows.length?'Todavía no hay empleados. '+(write?'Empezá por la dirección y asigná responsables al sumar personas.':''):
      view==='archive'&&!query?'Todavía no hay fichas archivadas.':'Sin coincidencias. Probá con otro filtro.';
    function card(p){
      const item=position.get(p.id),children=item?.children.length||0;
      const managers=item?.parents||[];
      const reports=managers.length===2?'Dirección compartida':'Reporta a';
      const role=labelFor(p.title_id);
      return `<div class="staff-node">
        <button type="button" class="staff-person" aria-pressed="${p===selected}" data-person="${esc(p.id)}">
          ${badge(p)}<span><small>${esc(p.department)}</small><b>${esc(p.full_name)}</b>
            ${role&&role!==p.job_title?`<span class="staff-role">${esc(role)}</span>`:''}${esc(p.job_title)}
            ${managers.length?`<span class="staff-reports">${reports} · ${managers.map(m=>esc(m.full_name)).join(' y ')}</span>`:''}
            ${write&&p.pending_username?'<span class="staff-pending">Acceso pendiente</span>':''}
          </span>
        </button>
        ${chart&&children?`<button type="button" class="staff-branch" aria-expanded="${!collapsed.has(p.id)}" aria-label="Equipo de ${esc(p.full_name)}" data-toggle="${esc(p.id)}">
          ${children} a cargo <span aria-hidden="true">${collapsed.has(p.id)?'+':'−'}</span></button>`:''}
        </div>`;
    }
    if(!shown.length)nodes.innerHTML=`<p class="staff-empty">${empty}</p>`;
    else if(!chart)nodes.innerHTML=shown.map(card).join('');
    else{
      const levels=new Map();
      for(const person of shown){
        const depth=position.get(person.id).depth;
        if(!levels.has(depth))levels.set(depth,[]);
        levels.get(depth).push(person);
      }
      nodes.innerHTML=[...levels].map(([depth,people])=>{
        const next=levels.get(depth+1);
        const shared=people.length===2&&next?.length===1&&people.every(p=>
          !collapsed.has(p.id)&&position.get(next[0].id).parents.includes(p));
        return `<section class="staff-tier${shared?' staff-pair':''}" aria-label="Nivel ${depth+1}">
          <h3>Nivel ${depth+1}</h3><div>${people.map(card).join('')}</div></section>`;
      }).join('');
    }
    drawDetail();
  }
  function drawDetail(){
    const p=selected;
    if(!p){detail.innerHTML='<h3>Ficha laboral</h3><p>La ficha registra el puesto y las funciones. El acceso al ERP se administra en Equipo.</p>';return}
    const item=position.get(p.id),managers=item?.parents||[],children=item?.children||[];
    const indirect=item?descendants(p.id).size-children.length:0;
    detail.innerHTML=`<div class="staff-profile">${badge(p)}<div><span>${p.active?esc(p.department):'Archivado'}</span>
      <h3>${esc(p.full_name)}</h3><p>${esc(p.job_title)}</p></div></div>
      <div class="staff-assignment">
        ${p.position_id?`<div><h4>Puesto</h4><p>${esc(labelFor(p.position_id))}</p></div>`:''}
        ${p.title_id?`<div><h4>Cargo</h4><p>${esc(labelFor(p.title_id))}</p></div>`:''}
      </div>
      ${write&&p.pending_username?`<div class="staff-intent"><h4>Acceso pendiente</h4>
        <p>@${esc(p.pending_username)} · ${esc(pendingRoles[p.pending_role]||'Sin rol previsto')}</p>
        <small>Falta verificar el correo y gestionar el alta. Cuando la cuenta esté en Equipo, vinculala desde Editar ficha.</small></div>`:
        `<h4>Usuario vinculado</h4><p>${p.profile_id?(account(p.profile_id)?esc(username(account(p.profile_id))):'Cuenta inactiva o no disponible'):'Sin vincular'}</p>`}
      ${write&&p.active&&app.hasPermission('team.manage')&&app.currentMembership?.role==='owner'&&p.pending_username?
        '<button class="btn btn-secondary" type="button" data-team>Gestionar alta en Equipo</button>':''}
      ${write&&p.profile_id?'<button class="mini-btn" type="button" data-unlink>Desvincular usuario</button>':''}
      ${p.branch_id?`<h4>Sucursal</h4><p>${esc(labelFor(p.branch_id))}</p>`:''}
      ${p.cost_center_id?`<h4>Centro de costos</h4><p>${esc(labelFor(p.cost_center_id))}</p>`:''}
      ${p.schedule_id?`<h4>Jornada</h4><p>${esc(labelFor(p.schedule_id))} · ${esc(shiftLabel(catalog.find(r=>r.id===p.schedule_id)))}</p>`:''}
      <h4>Descripción del puesto</h4><p class="staff-text">${esc(p.job_description||'Sin descripción cargada.')}</p>
      ${p.active&&app.hasPermission('employees.records')?'<button type="button" class="btn btn-secondary" data-records>Legajo y asistencia</button><button type="button" class="mini-btn" data-staff-log>Archivos privados</button>':''}
      ${item?`<h4>${managers.length===2?'Dirección compartida':'Reporta a'}</h4>${managers.length?managers.map(go).join(''):'<p>Sin responsable directo</p>'}
        <h4>Equipo a cargo</h4><p>${children.length} directo${children.length===1?'':'s'} · ${indirect} indirecto${indirect===1?'':'s'}</p>
        ${children.map(go).join('')}`:''}
      ${write?`<div class="sc-actions">
        ${p.active?'<button type="button" class="btn btn-primary" data-edit>Editar ficha</button><button type="button" class="btn btn-secondary" data-report>Sumar al equipo</button>':''}
        ${!children.length?`<button type="button" class="btn btn-secondary" data-archive>${p.active?'Archivar':'Reactivar'}</button>`:''}
      </div>${children.length?'<p>Reasigná los reportes directos antes de archivar esta ficha.</p>':''}`:''}`;
  }

  function edit(p=null,manager=null){
    if(!write||!live())return;
    const excluded=descendants(p?.id);
    const valid=active.filter(person=>person.id!==p?.id&&!excluded.has(person.id));
    const managerOptions=valid.map(person=>option(person.id,person.full_name+' · '+person.job_title)).join('');
    const available=team.filter(profile=>!rows.some(row=>row.id!==p?.id&&row.profile_id===profile.id));
    dialog.innerHTML=`<form class="staff-form employee-edit">
      <span class="eyebrow">RECURSOS HUMANOS</span><h2 id="staffTitle">${p?'Editar ficha':'Nuevo empleado'}</h2>
      <div class="employee-photo">
        <span class="staff-avatar" data-preview aria-hidden="true"></span>
        <div><label class="btn btn-secondary">Elegir foto<input data-photo type="file" accept="image/jpeg,image/png,image/webp"></label>
        <button type="button" class="mini-btn" data-remove-photo>Quitar foto</button>
        <small>JPG, PNG o WebP · Hasta 4 MB. Sin foto propia se usa la del usuario.</small>
        <p role="alert" data-image-error></p></div>
      </div>
      <label>Nombre y apellido<input required name="full_name" maxlength="120" autocomplete="off" autofocus></label>
      <label>Usuario del ERP<select name="profile_id"><option value="">Sin vincular</option>
        ${p?.profile_id&&!account(p.profile_id)?option(p.profile_id,'Cuenta inactiva o no disponible'):''}
        ${available.map(profile=>option(profile.id,username(profile))).join('')}</select></label>
      <small>Una cuenta por empleado en esta empresa. El vínculo conserva los permisos de Equipo.</small>
      <fieldset class="staff-intent" data-intent>
        <legend>Acceso pendiente · opcional</legend>
        <label>Usuario previsto<input name="pending_username" autocomplete="off" autocapitalize="none" maxlength="32" placeholder="Ej. usuario.ventas"></label>
        <label>Rol previsto<select name="pending_role"><option value="">Sin solicitud</option>
          ${Object.entries(pendingRoles).map(([key,label])=>option(key,label)).join('')}</select></label>
        <small>Solo prepara el alta. Guardar la ficha no crea la cuenta ni envía correos.</small>
      </fieldset>
      <h3>Organización</h3>
      <label>Área<input required list="staffAreas" name="department" maxlength="100" placeholder="Ej. Comercial"></label>
      <datalist id="staffAreas">${areaOptions.map(a=>option(a,a)).join('')}</datalist>
      <label>Jornada<select name="schedule_id"><option value="">Sin jornada fija</option>${catalogOptions('schedule',p?.schedule_id||null)}</select></label>
      <label>Cargo<select name="title_id"><option value="">Sin asignar</option>${catalogOptions('title',p?.title_id||null)}</select></label>
      <label>Puesto<select name="position_id" data-template><option value="">Personalizado</option>${catalogOptions('position',p?.position_id||null)}</select></label>
      <label>Título visible<input required name="job_title" maxlength="120" placeholder="Ej. Responsable de ventas"></label>
      <label>Sucursal<select name="branch_id"><option value="">Sin asignar</option>${catalogOptions('branch',p?.branch_id||null)}</select></label>
      <label>Centro de costos<select name="cost_center_id"><option value="">Sin asignar</option>${catalogOptions('cost_center',p?.cost_center_id||null)}</select></label>
      ${canConfigureStaff(app)?'<small>Administrá la lista de cargos y puestos en Configuración → Empleados.</small>':''}
      <label>Responsable directo<select name="manager_id"><option value="">Sin responsable directo</option>${managerOptions}</select></label>
      <label>Responsable compartido<select name="co_manager_id"><option value="">Sin segundo responsable</option>${managerOptions}</select></label>
      <small>Si elegís dos personas, ambas tendrán a este empleado en su equipo. La ficha se muestra una sola vez.</small>
      <label>Descripción del puesto<textarea rows="4" name="job_description" maxlength="2000" placeholder="Objetivos y responsabilidades del puesto"></textarea></label>
      <div role="alert"></div>
      <div class="sc-actions"><button type="button" data-cancel class="btn btn-secondary">Cancelar</button>
      <button type="submit" class="btn btn-primary">Guardar ficha</button></div></form>`;
    const form=dialog.querySelector('form'),fields=form.elements;
    for(const key of ['full_name','job_title','job_description'])fields[key].value=p?.[key]||'';
    fields.department.value=p?.department||manager?.department||'';
    fields.manager_id.value=p?.manager_id||manager?.id||'';
    for(const key of ['branch_id','cost_center_id','profile_id','position_id','title_id','schedule_id'])fields[key].value=p?.[key]||'';
    fields.co_manager_id.value=p?.co_manager_id||'';
    const syncManagers=()=>{
      const first=fields.manager_id.value,second=fields.co_manager_id;
      if(!first||first===second.value)second.value='';
      second.disabled=!first;
      for(const entry of second.options)entry.disabled=Boolean(first)&&first===entry.value;
    };
    fields.manager_id.onchange=syncManagers;
    syncManagers();
    fields.pending_username.value=p?.pending_username||'';
    fields.pending_role.value=p?.pending_role||'';
    const intent=form.querySelector('[data-intent]');
    const syncIntent=()=>{intent.hidden=intent.disabled=Boolean(fields.profile_id.value)};
    syncIntent();
    const portrait=bindPortrait(form,p,photos.get(p?.id),app,()=>account(fields.profile_id.value));
    fields.profile_id.onchange=()=>{
      syncIntent();
      const linked=account(fields.profile_id.value);
      if(linked&&!fields.full_name.value.trim())fields.full_name.value=linked.full_name;
      portrait.refresh();
    };
    let customDescription=false;
    fields.job_description.oninput=()=>{customDescription=true};
    const template=form.querySelector('[data-template]');
    if(template)template.onchange=()=>{
      const role=catalog.find(r=>r.id===template.value&&r.kind==='position');
      if(!role)return;
      fields.job_title.value=role.label;
      if(role.description&&(!customDescription||!fields.job_description.value||confirm('¿Reemplazar la descripción por la del puesto?'))){
        fields.job_description.value=role.description;
        customDescription=false;
      }
    };
    form.querySelector('[data-cancel]').onclick=()=>dialog.close();
    form.onsubmit=event=>{
      event.preventDefault();
      const values=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
      const feedback=form.querySelector('div[role=alert]');
      if(!values.full_name||!values.job_title||!values.department){feedback.textContent='Completá nombre, puesto y área.';return}
      const dept=departments.find(d=>d.label.toLowerCase()===values.department.toLowerCase());
      if(dept?.active===false&&dept.id!==p?.department_id){feedback.textContent='Este departamento está archivado. Elegí otra área.';return}
      values.department_id=dept?.id||null;
      values.department=dept?.label||values.department;
      for(const key of ['manager_id','co_manager_id','pending_username','pending_role','branch_id','cost_center_id','profile_id','position_id','title_id','schedule_id'])values[key]||=null;
      const managers=[values.manager_id,values.co_manager_id].filter(Boolean);
      if((values.co_manager_id&&(!values.manager_id||values.manager_id===values.co_manager_id))||
          managers.some(id=>!valid.some(v=>v.id===id))){
        feedback.textContent='Revisá los responsables. Elegí dos personas distintas de esta empresa.';return;
      }
      if(values.pending_username||values.pending_role){
        const login=values.pending_username?.toLowerCase();
        if(!validPendingLogin(login)){
          feedback.textContent='El usuario previsto debe tener de 3 a 32 caracteres, empezar con una letra y terminar con letra o número. Evitá espacios y puntos consecutivos.';return;
        }
        if(!Object.hasOwn(pendingRoles,values.pending_role)){
          feedback.textContent='Elegí el rol previsto para ese usuario o dejá ambos campos vacíos.';return;
        }
        if(team.some(member=>member.username?.toLowerCase()===login)||rows.some(r=>r.id!==p?.id&&r.pending_username===login)){
          feedback.textContent='Ese usuario ya está en Equipo o figura en otra ficha. Revisá la vinculación.';return;
        }
        values.pending_username=login;
      }
      persist(p,values,feedback,portrait.change());
    };
    dialog.showModal();
  }
  let busy=false;
  dialog.oncancel=event=>{if(busy)event.preventDefault()};
  async function persist(p,values,feedback,photo){
    if(busy||!live())return;
    busy=true;
    feedback.textContent='Guardando…';
    host.inert=true;
    dialog.inert=true;
    const previous=p?.photo_path;
    let uploaded,saved=false;
    try{
      if(photo!==undefined){
        uploaded=await savePortrait(app,org,photo);
        values.photo_path=uploaded;
        if(!live())throw Error('stale');
      }
      const id=await save(app,org,p,values);
      saved=true;
      if(photo!==undefined&&previous)await removePortrait(app,org,previous);
      if(live())showEmployees(app,id,values.active===false,'Ficha guardada. Organigrama actualizado.');
    }catch(error){
      if(!saved&&uploaded)await removePortrait(app,org,uploaded);
      if(live())feedback.textContent=error.code==='23505'?'El usuario ya está vinculado o pendiente en otra ficha de esta empresa.':
        error.message==='open_coverage'?'Resolvé las solicitudes pendientes o reasigná las coberturas antes de archivar.':
        error.code==='23514'?'Revisá la jerarquía, la cuenta y los valores del catálogo.':
        error.message==='portrait'?'No se pudo subir la foto. Volvé a intentarlo.':
        'No se pudo guardar. Actualizá las fichas y comprobá tus permisos.';
    }finally{host.inert=false;dialog.inert=false;busy=false}
  }
  search.oninput=area.onchange=accountFilter.onchange=draw;
  for(const [filter] of filters)filter.onchange=draw;
  const reset=()=>{accountFilter.value=area.value=search.value='';for(const [filter] of filters)filter.value='';collapsed.clear()};
  find('[data-reset]').onclick=()=>{reset();draw();search.focus()};
  fold.onclick=()=>{
    if(collapsed.size)collapsed.clear();
    else for(const {person,children} of tree)if(children.length)collapsed.add(person.id);
    draw();
  };
  if(canConfigureStaff(app))find('[data-catalog]').onclick=()=>editCatalog(app,dialog,catalog,()=>showEmployees(app,selected?.id,false,'Catálogo actualizado.'));
  find('[data-refresh]').onclick=()=>showEmployees(app,selected?.id,view==='archive');
  if(find('[data-absences]'))find('[data-absences]').onclick=()=>openAbsences(app,dialog,rows,catalog);
  if(write)find('[data-create]').onclick=()=>edit();
  find('.staff-switch').onclick=event=>{
    const kind=event.target.dataset.kind;
    if(!kind)return;
    reset();view=kind;draw();
  };
  nodes.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {toggle,person}=button.dataset;
    if(toggle){
      if(collapsed.has(toggle))collapsed.delete(toggle);else collapsed.add(toggle);
      draw();find('[data-toggle="'+CSS.escape(toggle)+'"]')?.focus({preventScroll:true});
    }else if(person){
      selected=byId.get(person);
      for(const btn of nodes.querySelectorAll('[data-person]'))btn.setAttribute('aria-pressed',String(btn===button));
      drawDetail();
      if(matchMedia('(max-width: 900px)').matches)detail.focus();
    }
  };
  detail.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||!selected)return;
    if(button.dataset.go){
      selected=byId.get(button.dataset.go);view='chart';reset();draw();
      find('[data-person="'+CSS.escape(selected.id)+'"]')?.focus();
    }else if(button.hasAttribute('data-staff-log')&&live())openRecord(app,button,'staff',selected,selected.full_name);
    else if(button.hasAttribute('data-records'))openRecords(app,dialog,selected,catalog,rows);
    else if(button.hasAttribute('data-team')&&live()&&app.hasPermission('team.manage'))app.setView('team');
    else if(button.hasAttribute('data-edit'))edit(selected);
    else if(write&&button.hasAttribute('data-unlink')){
      if(confirm('¿Desvincular la cuenta de esta ficha? El usuario conservará su acceso al ERP.'))
        persist(selected,{profile_id:null},find('.staff-status'));
    }
    else if(button.hasAttribute('data-report'))edit(null,selected);
    else if(write&&button.hasAttribute('data-archive')){
      if(selected.active&&!confirm('¿Archivar la ficha de '+selected.full_name+'? Se conservará en Archivo.'))return;
      persist(selected,{active:!selected.active,manager_id:null,co_manager_id:null},find('.staff-status'));
    }
  };
  draw();
}

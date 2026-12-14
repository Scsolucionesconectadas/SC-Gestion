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
    if(record)Object.assign(record,values,{revision:record.revision+1});
    else list.push({id:crypto.randomUUID(),organization_id:org,active:true,revision:1,...values});
    app.saveDemo();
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

// Produce a depth-first directory and subtree ranges without recursively nesting the DOM.
function hierarchy(active){
  const teams=new Map(),tree=[],position=new Map();
  for(const person of active){
    if(!teams.has(person.manager_id))teams.set(person.manager_id,[]);
    teams.get(person.manager_id).push(person);
  }
  const stack=(teams.get(null)||[]).map(person=>({person,depth:0})).reverse();
  while(stack.length){
    const node=stack.pop();
    if(node.exit){node.exit.end=tree.length;continue}
    if(position.has(node.person.id))continue;
    node.start=tree.length;
    node.children=teams.get(node.person.id)||[];
    tree.push(node);
    position.set(node.person.id,node);
    stack.push({exit:node});
    for(const person of [...node.children].reverse())stack.push({person,depth:node.depth+1});
  }
  return {tree,position};
}

const normalized=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export async function showEmployees(app,focusId=null,archived=false,notice=''){
  clearEmployees();
  const ticket=generation,org=app.activeOrganization.id,user=app.currentUser.id;
  const live=()=>ticket===generation&&app.activeView==='employees'&&org===app.activeOrganization?.id&&user===app.currentUser?.id&&canReadEmployees(app);
  const host=root(),{esc,initials}=app.format;
  const write=app.hasPermission('employees.write');
  host.innerHTML='<p role="status">Cargando organigrama…</p>';
  let rows;
  try{rows=await readEmployees(app,org)}
  catch{
    if(!live())return;
    host.innerHTML='<p role="alert">No se pudo cargar el directorio de esta empresa.</p><button type="button" class="btn btn-secondary">Reintentar</button>';
    host.querySelector('button').onclick=()=>showEmployees(app);
    return;
  }
  if(!live())return;
  rows.sort((a,b)=>a.full_name.localeCompare(b.full_name,'es'));
  const active=rows.filter(p=>p.active),areas=[...new Set(active.map(p=>p.department))].sort();
  const {tree,position}=hierarchy(active);
  const byId=new Map(rows.map(p=>[p.id,p]));
  const collapsed=new Set();
  let selected=byId.get(focusId),view=archived?'archive':'chart';
  const option=(value,text)=>`<option value="${esc(value)}">${esc(text)}</option>`;
  host.innerHTML=`<div class="staff">
    <div class="staff-head">
      <div><h2>Organigrama</h2><p>${esc(app.activeOrganization.name)} · ${active.length} en actividad · ${areas.length} áreas</p></div>
      <div class="sc-actions">
        <button type="button" class="btn btn-secondary" data-refresh>Actualizar</button>
        ${write?'<button type="button" class="btn btn-primary" data-create>+ Nuevo empleado</button>':''}
      </div>
    </div>
    <div role="status" class="staff-status">${esc(notice)}</div>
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
          </div>
        </div>
        <div class="staff-nodes"></div>
      </section>
      <section class="staff-detail" tabindex="-1" aria-label="Ficha laboral"></section>
    </div>
    <dialog class="staff-editor" aria-labelledby="staffTitle"></dialog>
  </div>`;
  const find=selector=>host.querySelector(selector);
  const search=find('input'),area=find('select'),nodes=find('.staff-nodes'),detail=find('.staff-detail'),dialog=find('dialog');
  const badge=p=>`<span class="staff-avatar" aria-hidden="true">${esc(initials(p.full_name))}</span>`;
  const go=p=>`<button type="button" class="staff-reference" data-go="${esc(p.id)}">${esc(p.full_name)}<small>${esc(p.job_title)}</small></button>`;
  function draw(){
    const query=normalized(search.value);
    const chart=view==='chart'&&!query&&!area.value;
    for(const btn of host.querySelectorAll('[data-kind]'))btn.setAttribute('aria-pressed',String(btn.dataset.kind===view));
    area.hidden=view==='archive';
    const shown=[];
    if(chart){
      for(let i=0;i<tree.length;){
        const item=tree[i];shown.push(item.person);
        i=collapsed.has(item.person.id)?item.end:i+1;
      }
    }else{
      for(const p of rows)if(p.active===(view!=='archive')&&(!area.value||p.department===area.value)&&
        normalized(p.full_name+' '+p.job_title).includes(query))shown.push(p);
    }
    if(!shown.includes(selected))selected=shown[0];
    const empty=!rows.length?'Todavía no hay empleados. '+(write?'Empezá por la dirección y asigná responsables al sumar personas.':''):
      view==='archive'&&!query?'Todavía no hay fichas archivadas.':'Sin coincidencias. Probá con otro filtro.';
    nodes.innerHTML=shown.length?shown.map(p=>{
      const item=position.get(p.id),depth=chart?item.depth:0,children=item?.children.length||0;
      const hint=chart?'Nivel '+(depth+1)+' · ':'';
      return `<div class="staff-node ${depth?'staff-child':''}" style="--depth:${Math.min(depth,5)}">
        ${chart&&children?`<button type="button" class="staff-branch" aria-expanded="${!collapsed.has(p.id)}" aria-label="Equipo de ${esc(p.full_name)}" data-toggle="${esc(p.id)}">${collapsed.has(p.id)?'+':'−'}</button>`:''}
        <button type="button" class="staff-person" aria-pressed="${p===selected}" data-person="${esc(p.id)}">
          ${badge(p)}<span><small>${hint}${esc(p.department)}</small><b>${esc(p.full_name)}</b>${esc(p.job_title)}</span>
          ${children?`<strong aria-label="${children} personas directas">${children}</strong>`:''}
        </button></div>`;
    }).join(''):`<p class="staff-empty">${empty}</p>`;
    drawDetail();
  }
  function drawDetail(){
    const p=selected;
    if(!p){detail.innerHTML='<h3>Ficha laboral</h3><p>La ficha registra el puesto y las funciones. El acceso al ERP se administra en Equipo.</p>';return}
    const item=position.get(p.id),manager=byId.get(p.manager_id),children=item?.children||[];
    const indirect=item?item.end-item.start-1-children.length:0;
    detail.innerHTML=`<div class="staff-profile">${badge(p)}<div><span>${p.active?esc(p.department):'Archivado'}</span>
      <h3>${esc(p.full_name)}</h3><p>${esc(p.job_title)}</p></div></div>
      <h4>Descripción del puesto</h4><p class="staff-text">${esc(p.job_description||'Sin descripción cargada.')}</p>
      ${item?`<h4>Reporta a</h4>${manager?go(manager):'<p>Sin responsable directo</p>'}
        <h4>Equipo a cargo</h4><p>${children.length} directo${children.length===1?'':'s'} · ${indirect} indirecto${indirect===1?'':'s'}</p>
        ${children.map(go).join('')}`:''}
      ${write?`<div class="sc-actions">
        ${p.active?'<button type="button" class="btn btn-primary" data-edit>Editar ficha</button><button type="button" class="btn btn-secondary" data-report>Sumar al equipo</button>':''}
        ${!children.length?`<button type="button" class="btn btn-secondary" data-archive>${p.active?'Archivar':'Reactivar'}</button>`:''}
      </div>${children.length?'<p>Reasigná los reportes directos antes de archivar esta ficha.</p>':''}`:''}`;
  }

  function edit(p=null,manager=null){
    if(!write||!live())return;
    const group=position.get(p?.id);
    const valid=active.filter(person=>{
      if(!group)return true;
      const node=position.get(person.id);
      return node&&(node.start<group.start||node.start>=group.end);
    });
    dialog.innerHTML=`<form class="staff-form">
      <span class="eyebrow">RECURSOS HUMANOS</span><h2 id="staffTitle">${p?'Editar ficha':'Nuevo empleado'}</h2>
      <p>Esta ficha no crea un usuario ni cambia permisos del ERP.</p>
      <label>Nombre y apellido<input required name="full_name" maxlength="120" autocomplete="off" autofocus></label>
      <label>Área<input required list="staffAreas" name="department" maxlength="100" placeholder="Ej. Comercial"></label>
      <datalist id="staffAreas">${areas.map(a=>option(a,a)).join('')}</datalist>
      <label>Puesto<input required name="job_title" maxlength="120" placeholder="Ej. Responsable de ventas"></label>
      <label>Responsable directo<select name="manager_id"><option value="">Sin responsable directo</option>
        ${valid.map(person=>option(person.id,person.full_name+' · '+person.job_title)).join('')}</select></label>
      <label>Descripción del puesto<textarea rows="4" name="job_description" maxlength="2000" placeholder="Objetivos y responsabilidades del puesto"></textarea></label>
      <div role="alert"></div>
      <div class="sc-actions"><button type="button" data-cancel class="btn btn-secondary">Cancelar</button>
      <button type="submit" class="btn btn-primary">Guardar ficha</button></div></form>`;
    const form=dialog.querySelector('form'),fields=form.elements;
    for(const key of ['full_name','job_title','job_description'])fields[key].value=p?.[key]||'';
    fields.department.value=p?.department||manager?.department||'';
    fields.manager_id.value=p?.manager_id||manager?.id||'';
    form.querySelector('[data-cancel]').onclick=()=>dialog.close();
    form.onsubmit=event=>{
      event.preventDefault();
      const values=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
      const feedback=form.querySelector('[role=alert]');
      if(!values.full_name||!values.job_title||!values.department){feedback.textContent='Completá nombre, puesto y área.';return}
      values.manager_id||=null;
      if(values.manager_id&&!valid.some(v=>v.id===values.manager_id)){feedback.textContent='Revisá el responsable elegido.';return}
      persist(p,values,feedback);
    };
    dialog.showModal();
  }
  let busy=false;
  dialog.oncancel=event=>{if(busy)event.preventDefault()};
  async function persist(p,values,feedback){
    if(busy||!live())return;
    busy=true;
    feedback.textContent='Guardando…';
    host.inert=true;
    dialog.inert=true;
    try{
      const id=await save(app,org,p,values);
      if(live())showEmployees(app,id,values.active===false,'Ficha guardada. Organigrama actualizado.');
    }catch(error){
      if(live())feedback.textContent=error.code==='23514'?'Revisá la jerarquía. Reasigná el equipo si hace falta.':
        'No se pudo guardar. Actualizá las fichas y comprobá tus permisos.';
    }finally{host.inert=false;dialog.inert=false;busy=false}
  }
  search.oninput=area.onchange=draw;
  const reset=()=>{area.value='';search.value='';collapsed.clear()};
  find('[data-refresh]').onclick=()=>showEmployees(app,selected?.id,view==='archive');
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
    }else if(button.hasAttribute('data-edit'))edit(selected);
    else if(button.hasAttribute('data-report'))edit(null,selected);
    else if(write&&button.hasAttribute('data-archive')){
      if(selected.active&&!confirm('¿Archivar la ficha de '+selected.full_name+'? Se conservará en Archivo.'))return;
      persist(selected,{active:!selected.active,manager_id:null},find('.staff-status'));
    }
  };
  draw();
}

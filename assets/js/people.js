const types={position:'Puesto',title:'Cargo',branch:'Sucursal',cost_center:'Centro de costos'};
export const canConfigureStaff=app=>['owner','admin'].includes(app.currentMembership?.role)&&
  app.currentMembership.active&&app.currentProfile?.active&&app.hasPermission('employees.view')&&app.hasPermission('employees.write');
const contracts={permanent:'Tiempo indeterminado',term:'Plazo fijo',services:'Servicios',other:'Otro'};
const events={attendance:'Asistencia',vacation:'Vacaciones',leave:'Licencia'};
const states={pending:'Pendiente',approved:'Aprobado',rejected:'Rechazado'};
const options=choices=>Object.entries(choices).map(([key,value])=>`<option value="${key}">${value}</option>`).join('');
const isoToday=org=>new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
const dateLabel=value=>value.split('-').reverse().join('/');

export async function staffRows(app,table,org,employee=null){
  if(app.activeOrganization?.id!==org||!app.hasPermission('employees.view')||
    (table!=='staff_catalog'&&!app.hasPermission('employees.records')))throw Error('access');
  if(app.mode==='demo')return (app.data[table]||[]).filter(r=>r.organization_id===org&&(!employee||r.employee_id===employee));
  const key=table==='staff_files'?'employee_id':'id',rows=[];
  for(;;){
    let query=app.supabase.from(table).select('*').eq('organization_id',org).order(key).limit(500);
    if(employee)query=query.eq('employee_id',employee);
    if(rows.length)query=query.gt(key,rows.at(-1)[key]);
    const {data,error}=await query;
    if(error||org!==app.activeOrganization?.id)throw Error('access');
    if(!data.length)return rows;
    rows.push(...data);
  }
}

async function write(app,org,table,fields,previous){
  if(org!==app.activeOrganization?.id||!app.hasPermission('employees.view')||
    !(table==='staff_catalog'?canConfigureStaff(app):app.hasPermission('employees.records')))throw Error('access');
  if(app.mode==='demo'){
    const rows=app.data[table]??=[];
    if(previous)Object.assign(previous,fields,{revision:(previous.revision||1)+1});
    else rows.push({organization_id:org,id:crypto.randomUUID(),revision:1,
      status:fields.kind==='attendance'?'approved':'pending',...fields});
    app.saveDemo();
    return;
  }
  const source=app.supabase.from(table);
  let query=previous?source.update(fields).eq('organization_id',org):
    source.insert({...fields,organization_id:org});
  if(previous)query=table==='staff_catalog'?query.eq('id',previous.id).eq('revision',previous.revision):
    table==='staff_files'?query.eq('employee_id',previous.employee_id).eq('revision',previous.revision):
    query.eq('id',previous.id).eq('status','pending');
  const {data,error}=await query.select(table==='staff_files'?'employee_id':'id').maybeSingle();
  if(error||!data)throw error||Error('stale');
}

async function send(dialog,submit){
  if(dialog.inert||!dialog.open)return;
  const feedback=dialog.querySelector('[role=alert]');
  dialog.inert=true;
  feedback.textContent='Guardando…';
  try{await submit()}
  catch(error){
    feedback.textContent=error.code==='23505'?'Ya existe ese nombre o número de legajo.':
      error.code==='23P01'?'Las fechas se superponen con otro registro.':
      'No se pudo guardar. Volvé a abrir la ficha y revisá los permisos.';
  }finally{dialog.inert=false}
}

export function editCatalog(app,dialog,catalog,reload,existing=null,kind='position'){
  if(!canConfigureStaff(app))return;
  const org=app.activeOrganization.id,esc=app.format.esc;
  dialog.innerHTML=`<form class="staff-form">
    <span class="eyebrow">ORGANIZACIÓN</span><h2 id="staffTitle">${existing?'Editar':'Agregar a'} la estructura</h2>
    <label>Tipo<select name="kind" ${existing?'disabled':''}>${options(types)}</select></label>
    <label>Nombre<input required name="label" maxlength="120" placeholder="Ej. Coordinación de ventas"></label>
    <label>Descripción<textarea name="description" maxlength="2000" rows="3"></textarea></label>
    <div role="alert"></div>
    <div class="sc-actions"><button type="button" class="btn btn-secondary" data-close-catalog>Cerrar</button>
      <button type="submit" class="btn btn-primary">${existing?'Guardar cambios':'Agregar al catálogo'}</button></div>
    <small>En Configuración → Empleados podés editar, archivar y reactivar los valores de esta empresa.</small>
  </form>`;
  const inputs=dialog.querySelector('form').elements;
  inputs.kind.value=existing?.kind||kind;
  inputs.label.value=existing?.label||'';
  inputs.description.value=existing?.description||'';
  dialog.querySelector('[data-close-catalog]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const form=event.target;
    const values=Object.fromEntries(new FormData(form));
    values.label=values.label.trim();
    if(!values.label||catalog.some(r=>r.id!==existing?.id&&r.kind===inputs.kind.value&&r.label.toLowerCase()===values.label.toLowerCase())){
      dialog.querySelector('[role=alert]').textContent='Ingresá un nombre único para este tipo.';return;
    }
    send(dialog,async()=>{
      await write(app,org,'staff_catalog',values,existing);
      if(dialog.isConnected){dialog.close();reload(inputs.kind.value)}
    });
  };
  dialog.showModal();
}

export async function mountStaffSettings(app,root,initial,notice=''){
  if(!canConfigureStaff(app))return root.replaceChildren();
  const org=app.activeOrganization.id,esc=app.format.esc;
  initial||=(root.dataset.staffOrg===org&&root.dataset.staffKind)||'position';
  root.dataset.staffOrg=org;
  root.innerHTML='<div class="staff staff-settings"><p role="status">Cargando estructura…</p></div>';
  const panel=root.firstElementChild;
  const current=()=>panel.isConnected&&app.activeView==='settings'&&org===app.activeOrganization?.id&&canConfigureStaff(app);
  let rows;
  try{rows=await staffRows(app,'staff_catalog',org)}
  catch{if(current())panel.textContent='No se pudo consultar el catálogo. Revisá la conexión y actualizá la página.';return}
  if(!current())return;
  rows.sort((a,b)=>a.label.localeCompare(b.label,'es'));
  const labels={position:'Puestos',title:'Cargos',branch:'Sucursales',cost_center:'Centros de costos'};
  const help={position:'Definí qué trabajo realiza la persona. La descripción se propone al asignar el puesto.',
    title:'Indicá el nivel o cargo interno, por ejemplo Dirección o Coordinación. No modifica los permisos del usuario.',
    branch:'Indicá el lugar de trabajo de cada equipo.',cost_center:'Clasificá las fichas según la unidad que administra sus costos.'};
  panel.innerHTML=`<div class="staff-head"><div><h2>Estructura de personal</h2><p>${esc(app.activeOrganization.name)}</p></div>
    <button type="button" class="btn btn-primary" data-add>Agregar</button></div>
    <div class="staff-switch" role="group" aria-label="Catálogos de empleados">${Object.entries(labels).map(([key,label])=>
      `<button type="button" data-group="${key}">${label} · ${rows.filter(r=>r.kind===key&&r.active!==false).length}</button>`).join('')}</div>
    <p data-hint></p><div class="staff-status" role="status">${esc(notice)}</div>
    <div class="staff-items"></div><dialog aria-labelledby="staffTitle" class="staff-editor"></dialog>`;
  const find=q=>panel.querySelector(q),dialog=find('dialog'),list=find('.staff-items');
  const reload=key=>mountStaffSettings(app,root,key,'Catálogo actualizado.');
  let kind=initial;
  const draw=()=>{
    root.dataset.staffKind=kind;
    find('[data-add]').textContent='+ Agregar '+types[kind].toLowerCase();
    for(const b of panel.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===kind));
    find('[data-hint]').textContent=help[kind]+' Al archivar un valor, se conserva en las fichas que ya lo usan.';
    list.innerHTML=rows.filter(r=>r.kind===kind).map(row=>`<article data-item="${esc(row.id)}">
      <div><small>${row.active===false?'Archivado':'Activo'}</small><br><b>${esc(row.label)}</b><p>${esc(row.description)}</p></div>
      <div class="sc-actions"><button type="button" class="btn btn-secondary" data-change>Editar</button>
        <button type="button" class="btn btn-secondary" data-toggle>${row.active===false?'Reactivar':'Archivar'}</button></div>
      </article>`).join('')||'<p class="staff-empty">El catálogo está vacío. Agregá el primer valor para poder elegirlo en una ficha.</p>';
  };
  find('[data-add]').onclick=()=>editCatalog(app,dialog,rows,reload,null,kind);
  find('.staff-switch').onclick=e=>{if(e.target.dataset.group){kind=e.target.dataset.group;draw()}};
  list.onclick=async e=>{
    const button=e.target.closest('button'),row=rows.find(r=>r.id===button?.closest('[data-item]')?.dataset.item);
    if(!current()||!row||button.disabled)return;
    if(button.hasAttribute('data-change'))return editCatalog(app,dialog,rows,reload,row);
    if(row.active!==false&&!confirm('¿Archivar '+row.label+' para nuevas asignaciones?'))return;
    button.disabled=true;
    try{await write(app,org,'staff_catalog',{active:row.active===false},row);if(current())reload(kind)}
    catch{if(current())find('[role=status]').textContent='No se confirmó el cambio. Actualizá el catálogo y revisá tus permisos.'}
    finally{button.disabled=false}
  };
  draw();
}

export async function openRecords(app,dialog,person){
  if(!app.hasPermission('employees.records'))return;
  const org=app.activeOrganization.id,esc=app.format.esc,today=isoToday(app.activeOrganization);
  const current=()=>dialog.isConnected&&dialog.open&&org===app.activeOrganization?.id&&app.hasPermission('employees.records');
  dialog.innerHTML='<div class="staff-form"><h2 id="staffTitle">Legajo</h2><p role="status">Consultando registros…</p></div>';
  dialog.showModal();
  const body=dialog.firstElementChild;
  async function render(notice=''){
    if(!current()||!body.isConnected)return;
    const [[file],days]=await Promise.all(['staff_files','staff_days'].map(table=>staffRows(app,table,org,person.id)));
    if(!current()||!body.isConnected)return;
    days.sort((a,b)=>b.starts_on.localeCompare(a.starts_on));
    const pending=days.filter(entry=>entry.status==='pending').length;
    const total=days.filter(d=>d.kind==='attendance'&&d.starts_on.startsWith(today.slice(0,7))).reduce((n,d)=>n+d.minutes,0);
    const end=file?.ends_on;
    body.innerHTML=`<div class="staff-head"><span class="eyebrow">LEGAJO · RR. HH.</span>
      <button class="btn btn-secondary" type="button" data-close-file>Cerrar</button></div>
      <h2 id="staffTitle">${esc(person.full_name)}</h2>
      <p>${pending} pendientes · ${Math.floor(total/60)} h ${total%60} min de asistencia este mes</p>
      ${end?`<p class="staff-status">Contrato ${end<today?'vencido el':'hasta el'} ${esc(dateLabel(end))}</p>`:''}
      <div role="status">${esc(notice)}</div>
      <div role="alert"></div>
      <details ${!file&&!notice?'open':''}><summary>Legajo y contrato ${file?'· '+esc(file.file_number):''}</summary>
      <form class="staff-form" data-file>
        <label>Número de legajo<input required name="file_number" maxlength="40"></label>
        <label>Tipo de contrato<select name="contract_kind">${options(contracts)}</select></label>
        <label>Ingreso<input name="starts_on" type="date" required></label>
        <label>Fin del contrato (opcional)<input name="ends_on" type="date"></label>
        <button class="btn btn-primary" type="submit">Guardar legajo</button>
      </form></details>
      <details><summary>Registrar asistencia o ausencia</summary>
        <form class="staff-form" data-day>
          <label>Registro<select name="kind">${options(events)}</select></label>
          <label>Desde<input type="date" required name="starts_on" value="${today}"></label>
          <label>Hasta<input type="date" required name="ends_on" value="${today}"></label>
          <label>Horas trabajadas<input type="number" required name="hours" step="0.25" min="0.25" max="24" value="8"></label>
          <button type="submit" class="btn btn-primary">Registrar</button>
        </form></details>
      <h3>Movimientos</h3>
      <div class="staff-items">${days.length?days.map((d,i)=>`<article>
        <b>${events[d.kind]} · ${states[d.status]}</b>
        <span>${esc(dateLabel(d.starts_on))}${d.ends_on!==d.starts_on?' al '+esc(dateLabel(d.ends_on)):''}${d.minutes?' · '+d.minutes/60+' h':''}</span>
        ${d.status==='pending'?`<div class="sc-actions" data-row="${i}">
          <button type="button" class="btn btn-secondary" data-choice="rejected">Rechazar</button>
          <button type="button" class="btn btn-primary" data-choice="approved">Aprobar</button></div>`:''}
      </article>`).join(''):'Todavía no hay registros.'}</div>`;
    body.querySelector('[data-close-file]').onclick=()=>dialog.close();
    const contract=body.querySelector('[data-file]'),day=body.querySelector('[data-day]'),fields=day.elements;
    if(file)for(const field of ['file_number','contract_kind','starts_on','ends_on'])contract.elements[field].value=file[field]||'';
    function displayDay(){
      const attendance=fields.kind.value==='attendance';
      for(const [input,hide] of [[fields.ends_on,attendance],[fields.hours,!attendance]]){
        input.disabled=hide;
        input.closest('label').hidden=hide;
      }
      fields.starts_on.max=attendance?today:'';
    }
    fields.kind.onchange=displayDay;
    displayDay();
    const fail=text=>{body.querySelector('[role=alert]').textContent=text};
    const store=(table,values,previous)=>send(dialog,async()=>{
      if(!current())return;
      await write(app,org,table,values,previous);
      await render('Registro guardado.');
    });
    contract.onsubmit=event=>{
      event.preventDefault();
      const values=Object.fromEntries(new FormData(contract));
      values.ends_on||=null;
      values.file_number=values.file_number.trim();
      if(!values.file_number||values.ends_on&&values.starts_on>values.ends_on)return fail('Revisá el número y las fechas del contrato.');
      if(!file)values.employee_id=person.id;
      store('staff_files',values,file);
    };
    day.onsubmit=event=>{
      event.preventDefault();
      const {kind,starts_on,ends_on=starts_on,hours}=Object.fromEntries(new FormData(day));
      if(ends_on<starts_on)return fail('La fecha final debe ser igual o posterior al inicio.');
      if(days.some(d=>d.status!=='rejected'&&d.starts_on<=ends_on&&d.ends_on>=starts_on))return fail('Las fechas se superponen con otro registro.');
      store('staff_days',{employee_id:person.id,kind,starts_on,ends_on,minutes:hours?Number(hours)*60:null});
    };
    for(const choice of body.querySelectorAll('[data-choice]'))choice.onclick=()=>{
      const previous=days[choice.closest('[data-row]').dataset.row];
      if(confirm('¿'+choice.textContent+' la solicitud de '+person.full_name+'?'))store('staff_days',{status:choice.dataset.choice},previous);
    };
  }
  try{await render()}
  catch{
    if(current()&&body.isConnected){
      body.innerHTML='<h2 id="staffTitle">No se pudo abrir el legajo</h2><button class="btn btn-secondary" type="button">Cerrar</button>';
      body.querySelector('button').onclick=()=>dialog.close();
    }
  }
}

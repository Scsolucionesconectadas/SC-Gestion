const types={position:'Puesto',title:'Cargo',department:'Departamento',schedule:'Jornada',branch:'Sucursal',cost_center:'Centro de costos'};
const weekday=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
export const shiftLabel=row=>row?.weekdays?
  row.weekdays.map(day=>weekday[day-1]).join(' ')+' · '+row.start_time.slice(0,5)+' a '+row.end_time.slice(0,5):'';
export const canConfigureStaff=app=>['owner','admin'].includes(app.currentMembership?.role)&&
  app.currentMembership.active&&app.currentProfile?.active&&app.hasPermission('employees.view')&&app.hasPermission('employees.write');
const contracts={permanent:'Tiempo indeterminado',term:'Plazo fijo',services:'Servicios',other:'Otro'};
const events={attendance:'Asistencia',vacation:'Vacaciones',leave:'Licencia'};
const states={pending:'Pendiente',approved:'Aprobado',rejected:'Rechazado'};
const options=choices=>Object.entries(choices).map(([key,value])=>`<option value="${key}">${value}</option>`).join('');
const isoToday=org=>new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
const dateLabel=value=>value.split('-').reverse().join('/');
const coverageLabel=(people,id)=>id?'Cubre '+(people.get(id)?.full_name||'personal de la empresa'):'Sin reemplazo';
export function blocksArchive(app,id){
  const today=isoToday(app.activeOrganization);
  return app.data.staff_days?.some(d=>d.organization_id===app.activeOrganization.id&&d.status!=='rejected'&&
    ((d.employee_id===id&&d.status==='pending')||(d.replacement_id===id&&d.ends_on>=today)));
}

function checkCoverage(app,org,row,rows){
  if(row.kind==='attendance'||row.status==='rejected')return;
  const id=row.replacement_id;
  if(!id&&row.status==='approved'&&app.data.industry?.coverage_required)throw Error('coverage_required');
  if(id&&(row.employee_id===id||!app.data.employees.some(e=>e.active&&e.id===id&&e.organization_id===org)))
    throw Error('invalid_replacement');
  if(rows.some(d=>d.organization_id===org&&d.id!==row.id&&d.status!=='rejected'&&d.kind!=='attendance'&&
    d.starts_on<=row.ends_on&&d.ends_on>=row.starts_on&&
    (d.replacement_id===row.employee_id||(id&&(d.employee_id===id||d.replacement_id===id)))))
    throw Error('coverage_conflict');
}

export async function staffRows(app,table,org,employee=null,period=null){
  if(app.activeOrganization?.id!==org||!app.hasPermission('employees.view')||
    (table!=='staff_catalog'&&!app.hasPermission('employees.records')))throw Error('access');
  if(app.mode==='demo')return (app.data[table]||[]).filter(r=>r.organization_id===org&&(!employee||r.employee_id===employee)&&
    (!period||r.kind!=='attendance'&&r.status!=='rejected'&&r.starts_on<=period.end&&r.ends_on>=period.start));
  const key=table==='staff_files'?'employee_id':'id',rows=[];
  for(;;){
    let query=app.supabase.from(table).select('*').eq('organization_id',org).order(key).limit(500);
    if(employee)query=query.eq('employee_id',employee);
    if(period)query=query.neq('kind','attendance').neq('status','rejected').lte('starts_on',period.end).gte('ends_on',period.start);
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
    if(table==='staff_days')checkCoverage(app,org,{...previous,...fields},rows);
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
    query.eq('id',previous.id).eq('status',previous.status);
  if(previous&&table==='staff_days'&&previous.status==='approved'){
    query=previous.coverage_at?query.eq('coverage_at',previous.coverage_at):query.is('coverage_at',null);
  }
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
    feedback.textContent=error.message==='coverage_conflict'?'Hay una ausencia o una cobertura que coincide con esas fechas. Revisá el calendario.':
      error.message==='coverage_required'?'Elegí un reemplazo para aprobar esta ausencia.':
      error.message==='invalid_replacement'?'Elegí otra persona activa de la empresa.':
      error.code==='23505'?'Ya existe ese nombre o número de legajo.':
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
    <fieldset class="staff-shift" hidden disabled>
      <legend>Jornada en horario local</legend>
      <div>${weekday.map((day,i)=>`<label><input type="checkbox" name="weekdays" value="${i+1}" ${(existing?.weekdays||[1,2,3,4,5]).includes(i+1)?'checked':''}><span>${day}</span></label>`).join('')}</div>
      <label>Entrada<input type="time" name="start_time" required></label>
      <label>Salida<input type="time" name="end_time" required></label>
      <small>La jornada debe empezar y terminar el mismo día.</small>
    </fieldset>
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
  inputs.start_time.value=existing?.start_time?.slice(0,5)||'09:00';
  inputs.end_time.value=existing?.end_time?.slice(0,5)||'17:00';
  const schedule=dialog.querySelector('.staff-shift');
  inputs.kind.onchange=()=>{
    schedule.hidden=schedule.disabled=inputs.kind.value!=='schedule';
    inputs.label.maxLength=inputs.kind.value==='department'?100:120;
  };
  inputs.kind.onchange();
  dialog.querySelector('[data-close-catalog]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const form=event.target;
    const values=Object.fromEntries(new FormData(form));
    values.label=values.label.trim();
    if(!schedule.disabled){
      values.weekdays=new FormData(form).getAll('weekdays').map(Number);
      if(!values.weekdays.length||values.start_time>=values.end_time){
        dialog.querySelector('[role=alert]').textContent='Elegí al menos un día y una salida posterior a la entrada.';return;
      }
    }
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
  const labels={position:'Puestos',title:'Cargos',department:'Departamentos',schedule:'Jornadas',branch:'Sucursales',cost_center:'Centros de costos'};
  const help={position:'Definí qué trabajo realiza la persona. La descripción se propone al asignar el puesto.',
    department:'Organizá las áreas que se sugieren al completar una ficha.',
    schedule:'Definí días y horarios de referencia. Las asistencias se registran por separado.',
    title:'Indicá el nivel o cargo interno, por ejemplo Dirección o Coordinación. No modifica los permisos del usuario.',
    branch:'Indicá el lugar de trabajo de cada equipo.',cost_center:'Clasificá las fichas según la unidad que administra sus costos.'};
  panel.innerHTML=`<div class="staff-head"><div><h2>Estructura de personal</h2><p>${esc(app.activeOrganization.name)}</p></div>
    <button type="button" class="btn btn-primary" data-add>Agregar</button></div>
    <div class="staff-switch" role="group" aria-label="Catálogos de empleados">${Object.entries(labels).map(([key,label])=>
      `<button type="button" data-group="${key}">${label} · ${rows.filter(r=>r.kind===key&&r.active!==false).length}</button>`).join('')}</div>
    ${app.currentMembership.role==='owner'?`<label class="staff-policy"><input type="checkbox" data-policy ${app.data.industry?.coverage_required?'checked':''}>
      Exigir reemplazo para aprobar vacaciones y licencias</label>`:''}
    <p data-hint></p><div class="staff-status" role="status">${esc(notice)}</div>
    <div class="staff-items"></div><dialog aria-labelledby="staffTitle" class="staff-editor"></dialog>`;
  const find=q=>panel.querySelector(q),dialog=find('dialog'),list=find('.staff-items');
  const reload=key=>mountStaffSettings(app,root,key,'Catálogo actualizado.');
  const policy=find('[data-policy]');
  if(policy)policy.onchange=async()=>{
    if(!current()||app.currentMembership.role!=='owner')return;
    const value=policy.checked;
    policy.disabled=true;
    try{
      if(app.mode!=='demo'){
        const {error}=await app.supabase.from('industry_profiles').update({coverage_required:value})
          .eq('organization_id',org).eq('coverage_required',!value).select('coverage_required').single();
        if(error)throw error;
      }
      if(!current())return;
      app.data.industry.coverage_required=value;
      if(app.mode==='demo')app.saveDemo();
      app.notify('Regla de aprobación guardada para esta empresa.');
    }catch{
      policy.checked=!value;
      if(current()){
        if(app.mode==='demo')app.data.industry.coverage_required=!value;
        find('[role=status]').textContent='No pudimos guardar la regla. Actualizá la página.';
      }
    }finally{policy.disabled=false}
  };
  let kind=initial;
  const draw=()=>{
    root.dataset.staffKind=kind;
    find('[data-add]').textContent='+ Agregar '+types[kind].toLowerCase();
    for(const b of panel.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===kind));
    find('[data-hint]').textContent=help[kind]+' Al archivar un valor, se conserva en las fichas que ya lo usan.';
    list.innerHTML=rows.filter(r=>r.kind===kind).map(row=>`<article data-item="${esc(row.id)}">
      <div><small>${row.active===false?'Archivado':'Activo'}</small><br><b>${esc(row.label)}</b>${kind==='schedule'?`<p>${esc(shiftLabel(row))}</p>`:''}<p>${esc(row.description)}</p></div>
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

export const validPendingLogin=login=>typeof login==='string'&&/^[a-z][a-z0-9._-]{1,30}[a-z0-9]$/.test(login)&&!login.includes('..');
export const pendingRoles={commercial:'Comercial',project_manager:'Proyectos',accounting:'Administración',collaborator:'Colaborador',viewer:'Lectura'};
const tracked={co_manager_id:'Responsable compartido',pending_username:'Usuario previsto',pending_role:'Rol previsto',
  job_title:'Puesto visible',department:'Área',active:'Estado',manager_id:'Responsable',
  title_id:'Cargo',position_id:'Puesto',branch_id:'Sucursal',cost_center_id:'Centro de costos',
  schedule_id:'Jornada',profile_id:'Usuario',department_id:'Departamento'};
export function trackDemoChange(app,person,prior){
  const snapshot=p=>p?Object.fromEntries(Object.keys(tracked).map(key=>[key,p[key]??null])):null;
  const before_state=snapshot(prior),after_state=snapshot(person);
  if(JSON.stringify(before_state)===JSON.stringify(after_state))return false;
  (app.data.staff_history??=[]).push({id:crypto.randomUUID(),organization_id:person.organization_id,
    employee_id:person.id,changed_by:app.currentProfile?.id,changed_at:new Date().toISOString(),before_state,after_state});
  return true;
}

function historyList(app,history,catalog,people){
  const esc=app.format.esc;
  const profile=id=>app.data.profiles.find(p=>p.id===id)?.full_name||'Cuenta no disponible';
  function describe(key,value){
    if(key==='active')return value?'Activo':'Archivado';
    if(!value)return 'Sin asignar';
    if(key==='profile_id')return profile(value);
    if(key==='pending_role')return pendingRoles[value]||'Sin asignar';
    if(key==='manager_id'||key==='co_manager_id')return people.find(p=>p.id===value)?.full_name||'Sin referencia';
    return key.endsWith('_id')?catalog.find(r=>r.id===value)?.label||'Sin referencia':value;
  }
  const date=new Intl.DateTimeFormat('es-AR',{dateStyle:'short',timeStyle:'short',timeZone:app.activeOrganization.timezone||'America/Argentina/Buenos_Aires'});
  return history.sort((a,b)=>b.changed_at.localeCompare(a.changed_at)).map(row=>{
    const prev=row.before_state,next=row.after_state;
    const fields=Object.keys(tracked).filter(key=>prev?prev[key]!==next[key]:next[key]!=null);
    return `<article><b>${prev?'Cambio de ficha':'Alta'} · ${esc(date.format(new Date(row.changed_at)))}</b>
      <small>${esc(row.changed_by?profile(row.changed_by):'Carga administrativa')}</small>${fields.map(key=>
        `<span>${tracked[key]} · ${prev?esc(describe(key,prev[key]))+' → ':''}${esc(describe(key,next[key]))}</span>`).join('')}</article>`;
  }).join('')||'<p>Sin cambios registrados desde la activación del historial.</p>';
}

export function openAbsences(app,dialog,people,catalog){
  if(!app.hasPermission('employees.records'))return;
  const org=app.activeOrganization.id,esc=app.format.esc;
  const byId=new Map(people.map(p=>[p.id,p]));
  const areas=[...new Set(people.map(p=>p.department))].sort();
  dialog.innerHTML=`<div class="staff-form">
    <div class="staff-head"><h2 id="staffTitle">Calendario de ausencias</h2><button type="button" class="btn btn-secondary" data-close>Cerrar</button></div>
    <label>Mes<input type="month" name="month" value="${isoToday(app.activeOrganization).slice(0,7)}"></label>
    <label>Área<select name="area"><option value="">Todas las áreas</option>${areas.map(name=>`<option>${esc(name)}</option>`).join('')}</select></label>
    <label>Cobertura<select name="coverage"><option value="">Todas</option><option value="yes">Con reemplazo</option><option value="no">Sin reemplazo</option></select></label>
    <div role="status"></div><div class="staff-month"></div><div class="staff-items"></div>
  </div>`;
  const body=dialog.firstElementChild,find=q=>body.querySelector(q);
  const month=find('[name=month]'),area=find('select'),grid=find('.staff-month'),list=find('.staff-items'),status=find('[role=status]');
  find('[data-close]').onclick=()=>dialog.close();
  let request=0;
  async function draw(){
    const ticket=++request;
    const current=()=>ticket===request&&body.isConnected&&dialog.open&&app.activeOrganization?.id===org&&app.hasPermission('employees.records');
    grid.replaceChildren();
    list.replaceChildren();
    if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month.value)){status.textContent='Elegí un mes válido.';return}
    const [year,number]=month.value.split('-').map(Number);
    const length=new Date(Date.UTC(year,number,0)).getUTCDate();
    const weekdayOffset=(new Date(Date.UTC(year,number-1,1)).getUTCDay()+6)%7;
    const day=n=>month.value+'-'+String(n).padStart(2,'0');
    status.textContent='Consultando ausencias…';
    let entries;
    try{entries=await staffRows(app,'staff_days',org,null,{start:day(1),end:day(length)})}
    catch{if(current())status.textContent='No se pudieron consultar las ausencias. Revisá la conexión.';return}
    if(!current())return;
    const coverage=find('[name=coverage]').value;
    entries=entries.filter(d=>byId.has(d.employee_id)&&(!area.value||byId.get(d.employee_id).department===area.value)
      &&(!coverage||Boolean(d.replacement_id)===(coverage==='yes')))
      .sort((a,b)=>a.starts_on.localeCompare(b.starts_on));
    const pending=entries.filter(d=>d.status==='pending').length;
    status.textContent=entries.length?`${entries.length-pending} aprobadas · ${pending} pendientes · ${entries.filter(d=>!d.replacement_id).length} sin reemplazo. Elegí un día para filtrar.`:'Sin ausencias para estos filtros.';
    const show=items=>{
      list.innerHTML=items.map((item,index)=>`<article><b>${esc(byId.get(item.employee_id).full_name)} · ${events[item.kind]}</b>
        <span>${states[item.status]} · ${esc(dateLabel(item.starts_on))} al ${esc(dateLabel(item.ends_on))}</span>
        <strong class="staff-coverage">${esc(coverageLabel(byId,item.replacement_id))}</strong>
        <button class="btn btn-secondary" type="button" data-file-index="${index}">Ver legajo</button></article>`).join('');
      list.onclick=e=>{
        const entry=items[e.target.closest('button')?.dataset.fileIndex];
        if(current()&&entry){dialog.close();openRecords(app,dialog,byId.get(entry.employee_id),catalog,people)}
      };
    };
    grid.innerHTML=weekday.map(d=>`<small>${d}</small>`).join('');
    const dates=Array.from({length},(_,i)=>entries.filter(d=>d.starts_on<=day(i+1)&&d.ends_on>=day(i+1)));
    for(const [index,items] of dates.entries()){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=index+1;
      if(!index)button.style.gridColumnStart=weekdayOffset+1;
      button.disabled=!items.length;
      if(items.length){
        button.setAttribute('aria-label',dateLabel(day(index+1))+' · Ausencias '+items.length);
        button.setAttribute('aria-pressed','false');
        button.onclick=()=>{
          const reset=button.getAttribute('aria-pressed')==='true';
          grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          button.setAttribute('aria-pressed',String(!reset));
          show(reset?entries:items);
        };
      }
      grid.append(button);
    }
    show(entries);
  }
  month.onchange=area.onchange=find('[name=coverage]').onchange=draw;
  dialog.showModal();
  draw();
}

export async function openRecords(app,dialog,person,catalog=[],people=[]){
  if(!app.hasPermission('employees.records'))return;
  const org=app.activeOrganization.id,esc=app.format.esc,today=isoToday(app.activeOrganization);
  const byId=new Map(people.map(p=>[p.id,p]));
  const replacements=id=>`<label>Reemplazo<select name="replacement_id"><option value="">Sin reemplazo</option>
    ${people.filter(p=>p.active&&p.id!==person.id&&p.organization_id===org).map(p=>
      `<option value="${esc(p.id)}" ${id===p.id?'selected':''}>${esc(p.full_name)} · ${esc(p.department)}</option>`).join('')}</select>
    <small>${app.data.industry?.coverage_required?'Obligatorio al aprobar. ':''}La cobertura no cambia permisos ni transfiere tareas.</small></label>`;
  const current=()=>dialog.isConnected&&dialog.open&&org===app.activeOrganization?.id&&app.hasPermission('employees.records');
  dialog.innerHTML='<div class="staff-form"><h2 id="staffTitle">Legajo</h2><p role="status">Consultando registros…</p></div>';
  dialog.showModal();
  const body=dialog.firstElementChild;
  async function render(notice=''){
    if(!current()||!body.isConnected)return;
    const [[file],days,history]=await Promise.all(['staff_files','staff_days','staff_history'].map(table=>staffRows(app,table,org,person.id)));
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
          ${replacements(null)}
          <button type="submit" class="btn btn-primary">Registrar</button>
        </form></details>
      <details data-history><summary>Historial laboral · ${history.length}</summary>
        <div class="staff-items">${historyList(app,history,catalog,people)}</div></details>
      <h3>Movimientos</h3>
      <div class="staff-items">${days.length?days.map((d,i)=>`<article>
        <b>${events[d.kind]} · ${states[d.status]}</b>
        <span>${esc(dateLabel(d.starts_on))}${d.ends_on!==d.starts_on?' al '+esc(dateLabel(d.ends_on)):''}${d.minutes?' · '+d.minutes/60+' h':''}</span>
        ${d.kind==='attendance'||d.status==='rejected'?'':d.status==='pending'||d.ends_on>=today?
          replacements(d.replacement_id):`<strong>${esc(coverageLabel(byId,d.replacement_id))}</strong>`}
        ${d.status==='approved'&&d.kind!=='attendance'&&d.ends_on>=today?`<div data-row="${i}"><button type="button" class="btn btn-secondary" data-choice="coverage">Guardar reemplazo</button></div>`:''}
        ${d.status==='pending'?`<div class="sc-actions" data-row="${i}">
          <button type="button" class="btn btn-secondary" data-choice="rejected">Rechazar</button>
          <button type="button" class="btn btn-primary" data-choice="approved">Aprobar</button></div>`:''}
      </article>`).join(''):'Todavía no hay registros.'}</div>`;
    body.querySelector('[data-close-file]').onclick=()=>dialog.close();
    const contract=body.querySelector('[data-file]'),day=body.querySelector('[data-day]'),fields=day.elements;
    if(file)for(const field of ['file_number','contract_kind','starts_on','ends_on'])contract.elements[field].value=file[field]||'';
    function displayDay(){
      const attendance=fields.kind.value==='attendance';
      for(const [input,hide] of [[fields.ends_on,attendance],[fields.hours,!attendance],[fields.replacement_id,attendance]]){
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
      store('staff_days',{employee_id:person.id,kind,starts_on,ends_on,minutes:hours?Number(hours)*60:null,
        replacement_id:kind==='attendance'?null:fields.replacement_id.value||null});
    };
    for(const choice of body.querySelectorAll('[data-choice]'))choice.onclick=()=>{
      const previous=days[choice.closest('[data-row]').dataset.row];
      const action=choice.dataset.choice;
      const replacement_id=choice.closest('article').querySelector('select').value||null;
      if(action==='coverage'&&replacement_id===(previous.replacement_id||null))return fail('Seleccioná un reemplazo diferente.');
      const values=action==='coverage'?{replacement_id}:action==='approved'?{status:action,replacement_id}:{status:action};
      if(confirm('¿'+choice.textContent+' para '+person.full_name+'?'))store('staff_days',values,previous);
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

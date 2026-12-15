import {taskControls} from './task-controls.js?v=20261214y';
import {mountTaskFiles} from './task-files.js?v=20261214z';
import {viewAllowed} from './module-store.js?v=20261214k';

import {records} from './record-rules.js';

function recipients(app,area='tasks',target){
  const required=records[area]?.view||{clients:['clients.view'],prospects:['crm.view'],proposals:['quotes.view'],tasks:['tasks.view'],projects:['projects.view'],support:['clients.view','tasks.view'],orders:['orders.view','clients.view']}[area];
  const members=app.data.organizationMemberships.filter(m=>{
    if(m.active===false||m.organization_id&&m.organization_id!==app.activeOrganization.id)return false;
    if(m.role==='owner')return true;
    const codes=target?.cashier&&target.cashier!==m.user_id?[...required,'pos.manage']:required;
    return codes.every(code=>m.permission_overrides?.[code]??(app.mode==='demo'||app.rolePermissionDefaults.some(rule=>
      rule.role===m.role&&rule.permission_code===code&&rule.allowed)));
  });
  const ids=new Set(members.map(m=>m.user_id));
  return app.data.profiles.filter(p=>ids.has(p.id)&&p.active!==false);
}
export function mentionedUsers(app,body,area,target){
  const names=new Set(Array.from(body.matchAll(/(?:^|[^\p{L}\d._@-])@([a-z0-9._-]+)/giu),m=>m[1].toLowerCase().replace(/[.]+$/,'')));
  return recipients(app,area,target).filter(p=>p.username&&names.has(p.username.toLowerCase())).map(p=>p.id);
}

export function mentionPicker(app,form,area,target){
  const field=form.elements.body;
  const {esc}=app.format;
  const open=document.createElement('button');
  open.type='button';open.className='mini-btn';open.textContent='@ Mencionar';
  const list=document.createElement('div');
  list.className='mention-results';list.hidden=true;list.id=(area||'task')+'MentionList';
  list.setAttribute('role','listbox');list.setAttribute('aria-label','Integrantes');
  field.setAttribute('aria-label','Comentario');field.setAttribute('aria-controls',list.id);
  field.setAttribute('aria-autocomplete','list');
  open.setAttribute('aria-controls',list.id);
  field.after(list,open);
  let start=0,index=0,matches=[];
  const close=()=>{list.hidden=true;open.setAttribute('aria-expanded','false');field.removeAttribute('aria-activedescendant')};
  function select(){
    for(const [i,row] of [...list.querySelectorAll('button')].entries())row.setAttribute('aria-selected',String(i===index));
    const row=list.querySelector('[aria-selected=true]');
    if(row){field.setAttribute('aria-activedescendant',row.id);row.scrollIntoView({block:'nearest'})}
  }
  function find(){
    const before=field.value.slice(0,field.selectionStart);
    const part=before.match(/(?:^|\s)@([a-z0-9._-]*)$/i);
    if(!part){close();return}
    start=before.length-part[1].length-1;index=0;
    const query=part[1].toLowerCase();
    matches=recipients(app,area,target).filter(person=>person.id!==app.currentUser.id&&person.username&&
      (person.username+' '+person.full_name).toLowerCase().includes(query)).slice(0,12);
    list.innerHTML=matches.map((person,i)=>`<button type="button" role="option" tabindex="-1" id="${list.id}Match${i}" data-index="${i}">
      <b>${esc(person.full_name)}</b> @${esc(person.username)}</button>`).join('')||'<small>No hay otros integrantes disponibles para esta búsqueda.</small>';
    list.hidden=false;open.setAttribute('aria-expanded','true');select();
  }
  function insert(person){
    if(!person)return;
    field.setRangeText('@'+person.username+' ',start,field.selectionStart,'end');
    field.focus();close();
  }
  open.onclick=()=>{
    if(!list.hidden){field.focus();close();return}
    const left=field.value.slice(0,field.selectionStart);
    field.setRangeText((left&&!/\s$/.test(left)?' ':'')+'@',field.selectionStart,field.selectionEnd,'end');
    field.focus();find();
  };
  field.addEventListener('input',find);
  field.addEventListener('click',find);
  field.addEventListener('keydown',e=>{
    if(list.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
    if(e.key==='Tab'){close();return}
    if(!matches.length)return;
    if(e.key==='Enter'){e.preventDefault();insert(matches[index]);return}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();index=(index+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length;select();
    }
  });
  list.onmousedown=e=>e.preventDefault();
  list.onclick=e=>insert(matches[e.target.closest('button')?.dataset.index]);
  form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))close()});
  close();
}

function editor(app,task,persist){
  const {esc}=app.format;
  const panel=document.createElement('details');
  panel.className='task-edit';
  const date=task.due_at?new Date(task.due_at):null;
  const due=date?new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  const members=recipients(app);
  const options=(choices,selected)=>Object.entries(choices).map(([key,value])=>
    `<option value="${esc(key)}" ${key===selected?'selected':''}>${esc(value)}</option>`).join('');
  panel.innerHTML=`<summary>Editar datos de la tarea</summary>
    <form class="action-form" id="taskEditForm">
    <label class="full-field">Título<input name="title" value="${esc(task.title)}" required maxlength="180"></label>
    <label class="full-field">Descripción<textarea name="description" rows="3" maxlength="5000">${esc(task.description||'')}</textarea></label>
    <label>Responsable<select name="assigned_to"><option value="">Sin asignar</option>
      ${task.assigned_to&&!members.some(m=>m.id===task.assigned_to)?'<option selected value="keep">Mantener responsable actual</option>':''}
      ${options(Object.fromEntries(members.map(p=>[p.id,p.full_name])),task.assigned_to)}</select></label>
    <label>Vencimiento<input type="datetime-local" name="due_at" value="${due}"></label>
    <label>Estado<select name="status">${options({pendiente:'Pendiente',en_progreso:'En curso',completada:'Completada',cancelada:'Cancelada'},task.status)}</select></label>
    <label>Prioridad<select name="priority">${options({baja:'Baja',media:'Media',alta:'Alta',urgente:'Urgente'},task.priority)}</select></label>
    <label>Estimación en minutos<input type="number" min="0" max="100000" name="estimated_minutes" value="${esc(String(task.estimated_minutes??''))}"></label>
    <div class="form-actions"><button type="reset" class="btn btn-secondary">Cancelar</button><button type="submit" class="btn btn-primary">Guardar tarea</button></div>
    </form>`;
  const form=panel.querySelector('form');
  taskControls(form,members);
  form.onreset=()=>{panel.open=false};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!app.hasPermission('tasks.write')||task.organization_id!==app.activeOrganization.id||!viewAllowed(app,'tasks'))return;
    const values=Object.fromEntries(new FormData(form));
    const owner=values.assigned_to;
    if(owner&&owner!=='keep'&&!recipients(app).some(person=>person.id===owner))return app.notify('Revisá el responsable.');
    if(!values.title.trim())return app.notify('Escribí un título para la tarea.');
    const patch={title:values.title.trim(),description:values.description.trim()||null,priority:values.priority,
      status:values.status,estimated_minutes:values.estimated_minutes===''?null:Number(values.estimated_minutes)};
    if(owner!=='keep')patch.assigned_to=owner||null;
    if(values.due_at!==due)patch.due_at=values.due_at?new Date(values.due_at).toISOString():null;
    if(task.status!==values.status)patch.completed_at=values.status==='completada'?new Date().toISOString():null;
    const button=form.querySelector('[type=submit]');
    button.disabled=true;
    try{await persist(task.id,patch)}finally{button.disabled=false}
  };
  return panel;
}
export function setupCollaboration(app,task,persist){
  const detail=document.querySelector('#actionBody .task-detail');
  detail.dataset.taskId=task.id;detail.dataset.org=task.organization_id;
  const comment=detail.querySelector('#taskCommentForm');
  if(comment)mentionPicker(app,comment);
  const files=document.createElement('div');
  detail.querySelector('.comment-section').before(files);
  mountTaskFiles(files,app,task);
  const jumps=detail.querySelector('.task-detail-actions');
  for(const [target,label,icon] of [['.task-files','Archivos','paperclip'],['.comment-section','Conversación','messages-square']]){
    const section=detail.querySelector(target);
    if(!section)continue;
    const jump=document.createElement('button');
    jump.type='button';jump.className='btn btn-secondary';
    jump.innerHTML='<i data-lucide="'+icon+'"></i>'+label;
    jump.onclick=()=>{
      section.tabIndex=-1;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    };
    jumps.append(jump);
  }
  if(app.hasPermission('tasks.write'))detail.querySelector('.task-detail-actions').before(editor(app,task,persist));
  window.lucide?.createIcons();
}

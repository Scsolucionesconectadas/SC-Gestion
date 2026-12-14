import {mountWorkLog} from './work-records.js?v=20261214z';
import {projectLoad} from './project-load.js?v=20261214z';
const sections={overview:'Resumen',tasks:'Tareas',tracking:'Seguimiento',load:'Carga semanal',team:'Equipo y archivos',history:'Historial'};
const boards=[['pendiente','Pendientes'],['en_progreso','En curso'],['completada','Completadas']];
const icon=name=>`<i data-lucide="${name}" aria-hidden="true"></i>`;
const closed=task=>['completada','cancelada'].includes(task.status);

export function setupProjectSpace(app,tools){
  const view=document.getElementById('projectsView'),root=document.getElementById('projectSpace');
  const {esc,fmtDate,fmtDateTime}=app.format;
  const allowed=key=>tools.viewAllowed(app,key)&&app.hasPermission(key+'.view');
  const person=id=>esc(tools.ownerName(id));
  const overdue=task=>!closed(task)&&task.due_at&&Date.parse(task.due_at)<Date.now();
  function visit(id,section){
    const url=new URL(location.href);
    for(const [key,value] of Object.entries({project:id,section})){
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    if(url.href!==location.href)history.pushState({...history.state,projectPage:true},'',url);
    render();
    (root.querySelector('h2')||view.querySelector('[data-enter-project]'))?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
  view.addEventListener('click',event=>{
    const button=event.target.closest('[data-enter-project],[data-section],[data-return-projects],[data-add-project-task]');
    if(!button||app.activeView!=='projects'||!tools.ready()||!allowed('projects'))return;
    if(button.dataset.enterProject)return visit(button.dataset.enterProject);
    if(button.hasAttribute('data-return-projects'))return visit();
    if(button.dataset.section)return visit(root.dataset.id,button.dataset.section);
    if(allowed('tasks')&&app.hasPermission('tasks.write')){
      app.openAction('task');
      const field=document.querySelector('#actionForm select[name=project_id]');
      if(field)field.value=root.dataset.id;
    }
  });
  window.addEventListener('popstate',()=>{
    if(tools.ready()&&new URL(location.href).searchParams.get('view')==='projects')app.setView('projects');
  });
  window.addEventListener('sc:workspace',render);

  function render(){
    const url=new URL(location.href),id=url.searchParams.get('project');
    const org=app.activeOrganization?.id;
    const project=id&&app.activeView==='projects'&&org&&tools.ready()&&allowed('projects')&&
      app.data.projects.find(p=>p.id===id&&p.organization_id===org);
    root.hidden=!project;
    view.querySelector('.page-toolbar').hidden=!!project;
    document.getElementById('projectGrid').hidden=!!project;
    if(!project){root.replaceChildren();delete root.dataset.id;return}
    const own=row=>row.organization_id===org&&row.project_id===id;
    const tasksVisible=allowed('tasks'),documentsVisible=allowed('documents');
    const tasks=tasksVisible?app.data.tasks.filter(own).sort((a,b)=>(a.due_at||'9999').localeCompare(b.due_at||'9999')):[];
    const files=documentsVisible?app.data.documents.filter(own):[];
    const client=allowed('clients')&&app.data.clients.find(c=>c.id===project.client_id&&c.organization_id===org);
    const pending=tasks.filter(t=>!closed(t));
    const late=pending.filter(overdue);
    const section=url.searchParams.get('section');
    const tabs=Object.keys(sections).filter(key=>!['tasks','load'].includes(key)||tasksVisible);
    const page=tabs.includes(section)?section:'overview';
    const progress=Math.min(100,Math.max(0,Number(project.progress)||0));
    const add=tasksVisible&&project.status!=='cancelled'&&app.hasPermission('tasks.write')?
      `<button class="btn btn-primary" data-add-project-task>${icon('plus')}Nueva tarea</button>`:'';
    const taskRow=task=>`<article class="ps-task">
      <button data-task-open="${esc(task.id)}">${esc(task.title)}</button>
      <small>${person(task.assigned_to)}</small>
      <span class="${overdue(task)?'ps-late':''}">${overdue(task)?'Vencida · ':''}${task.due_at?fmtDate(task.due_at):'Sin vencimiento'}</span>
      ${app.hasPermission('tasks.write')?`<button class="mini-btn" data-task-toggle="${esc(task.id)}">${closed(task)?'Reabrir':'Completar'}</button>`:''}
    </article>`;
    root.dataset.id=id;
    root.innerHTML=`<button class="ps-return" data-return-projects>${icon('arrow-left')}Proyectos</button>
      <div class="ps-title"><div><h2 tabindex="-1">${esc(project.name)}</h2>
        <p>${esc(client?.business_name||'')} ${client?' · ':''}${person(project.owner_id)} · ${esc(tools.statusNames[project.status]||'Sin estado')}</p></div>
        <div><button class="btn btn-secondary" data-project-open="${esc(id)}">${icon('folder-open')}Ficha</button>${add}</div></div>
      <nav aria-label="Vistas del proyecto">${tabs.map(key=>`<button data-section="${key}" ${key===page?'aria-current="page"':''}>${sections[key]}${key==='tasks'?' ('+tasks.length+')':''}</button>`).join('')}</nav>
      <div class="ps-body"></div>`;
    const body=root.querySelector('.ps-body');
    if(page==='overview'){
      body.innerHTML=`<div class="ps-overview"><section>
        <h3>Avance informado</h3><div class="ps-progress"><strong>${progress} %</strong><progress max="100" value="${progress}"></progress></div>
        <p>${esc(project.description||'Sin descripción.')}</p>
        <p>${icon('calendar-days')} Entrega · ${fmtDate(project.due_date)}</p>
        ${app.hasPermission('projects.write')?`<button class="mini-btn" data-project-progress="${esc(id)}">Actualizar avance</button>`:''}
        <button class="mini-btn" data-section="tracking">Ver hitos y horas ${icon('arrow-right')}</button>
        ${documentsVisible?`<h3>Documentos</h3>${files.map(f=>f.storage_path?`<button class="ps-file" data-document-open="${esc(f.id)}">${icon('file-text')}${esc(f.title)}</button>`:esc(f.title)).join(' ')||'<p>Sin documentos vinculados.</p>'}`:''}
        </section>
        ${tasksVisible?`<section><h3>Próximas tareas</h3>
        <p>${pending.length} abiertas · ${late.length} vencidas</p>
        ${pending.slice(0,4).map(taskRow).join('')||'<p>Sin tareas pendientes.</p>'}
        <button class="ps-return" data-section="tasks">Ver tablero ${icon('arrow-right')}</button></section>`:''}</div>`;
    }else if(page==='tasks'){
      body.innerHTML=`<div class="ps-filter"><input type="search" aria-label="Buscar tarea o responsable" placeholder="Buscar tarea o responsable">
        <label><input type="checkbox"> Solo vencidas</label></div><div class="ps-board"></div>`;
      const filter=()=>{
        const search=body.querySelector('[type=search]').value.trim().toLowerCase();
        const filtered=tasks.filter(t=>(!body.querySelector('[type=checkbox]').checked||overdue(t))&&
          (t.title+' '+tools.ownerName(t.assigned_to)).toLowerCase().includes(search));
        const stages=filtered.some(t=>t.status==='cancelada')?[...boards,['cancelada','Canceladas']]:boards;
        body.querySelector('.ps-board').innerHTML=stages.map(([key,label])=>{
          const rows=filtered.filter(t=>t.status===key);
          return `<section><h3>${label} <small>${rows.length}</small></h3>${rows.map(taskRow).join('')||'<p>Sin tareas en esta etapa.</p>'}</section>`;
        }).join('');
      };
      body.querySelector('.ps-filter').oninput=filter;filter();
    }else if(page==='load'){
      body.innerHTML=projectLoad(app,project,person);
    }else if(page==='team'){
      body.innerHTML='<section class="panel" data-team-log></section>';
      mountWorkLog(app,body.querySelector('[data-team-log]'),'projects',project);
    }else if(page==='tracking'){
      body.innerHTML='<div class="project-file"><section></section></div>';
      tools.mountExecution(body.querySelector('section'),app,project,tools.ownerOptions,tools.isoDate);
    }else{
      const events=[];
      const record=(date,title,detail)=>{if(Number.isFinite(Date.parse(date)))events.push({date,title,detail})};
      record(project.created_at,'Alta de proyecto',project.name);
      record(project.updated_at,'Última actualización del proyecto',progress+' % de avance informado');
      const names=new Map(tasks.map(task=>[task.id,task.title]));
      for(const task of tasks){
        record(task.created_at,'Tarea creada',task.title);
        record(task.completed_at,'Tarea completada',task.title);
      }
      for(const row of app.data.taskComments||[]){
        if(row.organization_id===org&&names.has(row.task_id))record(row.created_at,'Comentario en tarea',names.get(row.task_id));
      }
      for(const file of files)record(file.created_at,'Documento registrado',file.title);
      body.innerHTML=`<section class="ps-log"><h3>Actividad con fecha</h3>
        <p>Incluye el último avance y los registros vinculados que podés consultar.</p>
        ${events.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).map(e=>`<div><time>${fmtDateTime(e.date)}</time><b>${esc(e.title)}</b><span>${esc(e.detail)}</span></div>`).join('')||'<p>Todavía no hay movimientos con fecha.</p>'}</section>`;
    }
    tools.lucideRefresh();
  }
}

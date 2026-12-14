import {mountCosts,priceDemo} from './project-costs.js?v=20261214r';

const formatHours = value => new Intl.NumberFormat('es-AR', {maximumFractionDigits: 2}).format(value) + ' h';
const sameProject = (row, project) => row.project_id === project.id && row.organization_id === project.organization_id;
const sumHours = (rows, field) => rows.reduce((sum, row) => sum + Math.round(Number(row[field]) * 100), 0) / 100;

export const soldHours = items => sumHours(items.filter(row => String(row.unit).trim().toLowerCase() === 'hora'), 'quantity');

export function seedDemoStages(data, quote) {
  if (quote.status !== 'aceptada' || !quote.converted_project_id) return;
  if (data.projectMilestones.some(row => row.organization_id === quote.organization_id &&
    row.project_id === quote.converted_project_id && row.source_proposal_id === quote.id)) return;
  const source = row => row.organization_id === quote.organization_id && row.proposal_id === quote.id;
  const version = data.proposalVersions.find(row => source(row) && Number(row.version) === Number(quote.version));
  const sections = version?.snapshot?.sections ?? data.proposalSections.filter(source)
    .sort((a,b) => a.position - b.position || a.id.localeCompare(b.id))
    .map(section => ({...section, items: data.proposalItems.filter(row => source(row) && row.section_id === section.id)}));
  sections.forEach((section, index) => {
    data.projectMilestones.push({id: crypto.randomUUID(), organization_id: quote.organization_id, project_id: quote.converted_project_id,
      title: section.title, sold_hours: soldHours(section.items || []), source_proposal_id: quote.id, source_version: quote.version,
      source_position: index + 1, created_at: new Date().toISOString()});
  });
}

export async function readExecution(app, organizationId, projectId) {
  if (app.mode === 'demo') {
    const matches = row => row.organization_id === organizationId && (!projectId || row.project_id === projectId);
    return {milestones: app.data.projectMilestones.filter(matches), entries: app.data.projectTimeEntries.filter(matches)};
  }
  async function read(table) {
    const rows = [];
    const size = 250;
    for (let start = 0; ; start += size) {
      let query = app.supabase.from(table).select('*').eq('organization_id', organizationId);
      if (projectId) query = query.eq('project_id', projectId);
      const {data, error} = await query.order('id').range(start, start + size - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < size) return rows;
    }
  }
  const [milestones, entries] = await Promise.all([read('project_milestones'), read('project_time_entries')]);
  return {milestones, entries};
}

export function mountExecution(root, app, project, ownerOptions, today, financial=false) {
  const {esc, fmtDate} = app.format;
  const org = project.organization_id;
  const user = app.currentUser.id;
  const current = () => root.isConnected && app.activeOrganization?.id === org && app.currentUser?.id === user && app.hasPermission('projects.view');
  const manage = () => app.hasPermission('projects.write');
  const logHours = () => manage() || app.hasPermission('tasks.write');
  const person = id => app.data.profiles.find(p => p.id === id)?.full_name || 'Usuario del proyecto';
  const tasks = () => app.hasPermission('tasks.view') ? app.data.tasks.filter(row => sameProject(row,project)) : [];
  const option = (value, label) => '<option value="'+esc(value)+'">'+esc(label)+'</option>';
  let milestones = [], entries = [], busy = false;
  let keepHistory = false;
  const canReview = entry => manage() && (user!==entry.user_id || app.currentMembership?.role==='owner');
  const canCorrect = entry => logHours() && user===entry.user_id;
  const actions = {approve:'Aprobado',return:'Devuelto',resubmit:'Corregido'};
  const states = {pending:'Por revisar',returned:'Para corregir',approved:'Aprobado'};

  function planFields(row) {
    return '<label>Responsable<select name="responsible_id"><option value="">Sin asignar</option>'+ownerOptions(row?.responsible_id)+'</select></label>'+
      '<label>Fecha de entrega<input name="due_date" type="date" value="'+esc(row?.due_date || '')+'"></label>';
  }
  function editor(label, kind, fields, submit, id = '') {
    return '<details class="execution-editor"><summary>'+label+'</summary><form class="form-grid" data-kind="'+kind+'" data-id="'+esc(id)+'">'+
      fields+'<button type="submit" class="btn primary">'+submit+'</button></form></details>';
  }
  function stageMarkup(stage, used) {
    const source = stage.source_proposal_id ? 'Presupuesto · v'+esc(stage.source_version) : 'Hito manual';
    const state = stage.accepted_at ? 'Aceptado el '+esc(fmtDate(stage.accepted_at))+' por '+esc(person(stage.accepted_by)) : 'Pendiente de aceptación';
    return '<li class="execution-stage"><b>'+esc(stage.title)+'</b><small>'+source+' · '+state+'</small>'+
      '<span>'+esc(stage.responsible_id ? person(stage.responsible_id) : 'Sin responsable')+' · '+esc(stage.due_date ? fmtDate(stage.due_date+'T12:00:00') : 'Sin fecha de entrega')+'</span>'+
      '<span>Vendidas '+formatHours(stage.sold_hours || 0)+' · Trabajadas '+formatHours(used)+' · Saldo '+formatHours((stage.sold_hours || 0)-used)+'</span>'+
      (manage() && !stage.accepted_at ? editor('Planificar entrega','plan',planFields(stage),'Guardar entrega',stage.id)+
        '<button type="button" class="mini-btn" data-accept="'+esc(stage.id)+'">Aceptar hito</button>' : '')+'</li>';
  }
  function reviewMarkup(entry){
    const state=entry.review_state||'pending',history=entry.review_history||[];
    const canAct=app.mode==='demo'||Array.isArray(entry.review_history);
    let controls='';
    if(canAct&&state==='pending'&&canReview(entry)){
      controls=`<button type="button" class="mini-btn" data-approve="${esc(entry.id)}">Aprobar horas</button>`+
        editor('Devolver para corregir','return','<label>Motivo de devolución<input name="reason" required minlength="3" maxlength="300"></label>','Devolver parte',entry.id);
    }else if(canAct&&state==='returned'&&canCorrect(entry)){
      controls=editor('Corregir parte','resubmit',`
        <label>Fecha de trabajo<input name="work_date" type="date" value="${esc(entry.work_date)}" required></label>
        <label>Horas corregidas<input name="hours" type="number" min="0.01" max="24" step="0.01" value="${esc(entry.hours)}" required></label>
        <label>Detalle corregido<input name="note" value="${esc(entry.note)}" required maxlength="500"></label>`,'Enviar a revisión',entry.id);
    }
    const log=history.map(event=>`<p><b>${esc(actions[event.action])}</b> · ${esc(person(event.actor))} · ${esc(fmtDate(event.at))}
      ${event.reason?' · '+esc(event.reason):''}
      ${event.action==='resubmit'?'<br>Anterior · '+formatHours(event.hours)+' · '+esc(fmtDate(event.work_date+'T12:00:00'))+' · '+esc(event.note):''}</p>`).join('');
    return `<span class="review-state" data-state="${esc(state)}">${esc(states[state])}</span>
      ${state==='returned'?'<strong>'+esc(history.at(-1)?.reason||'')+'</strong>':''}
      <div class="review-actions">${controls}</div>
      ${log?'<details><summary>Historial de revisión ('+history.length+')</summary>'+log+'</details>':''}`;
  }
  function render(message = '') {
    milestones.sort((a,b) => (a.source_position ?? Infinity)-(b.source_position ?? Infinity) || (a.created_at || '').localeCompare(b.created_at || '') || a.id.localeCompare(b.id));
    entries.sort((a,b) => b.work_date.localeCompare(a.work_date) || a.id.localeCompare(b.id));
    const sold = sumHours(milestones,'sold_hours'), used = sumHours(entries,'hours');
    const approved=sumHours(entries.filter(row=>row.review_state==='approved'),'hours');
    const returned=sumHours(entries.filter(row=>row.review_state==='returned'),'hours');
    const taskList = tasks();
    const usedByStage = new Map();
    for (const entry of entries) {
      usedByStage.set(entry.milestone_id,(usedByStage.get(entry.milestone_id) || 0) + Math.round(100 * entry.hours));
    }
    const stageNames = new Map(milestones.map(row => [row.id,row.title]));
    const taskNames = new Map(taskList.map(row => [row.id,row.title]));
    const tickets=(app.data.tickets||[]).filter(t=>sameProject(t,project));
    const openTickets=tickets.filter(t=>t.status!=='resolved'&&app.hasPermission('tasks.write'));
    root.innerHTML = '<h3>Hitos y horas</h3><dl class="execution-totals">'+
      [['Vendidas',sold],['Trabajadas',used],['Restantes',sold-used]].map(([label,value]) => '<div><dt>'+label+'</dt><dd>'+formatHours(value)+'</dd></div>').join('')+'</dl>'+
      (used > sold ? '<p class="execution-overrun">Se superaron las horas vendidas en '+formatHours(used-sold)+'.</p>' : '')+
      (entries.length?'<p class="review-totals">Aprobadas '+formatHours(approved)+' · En revisión '+formatHours(used-approved-returned)+' · Para corregir '+formatHours(returned)+'</p>':'')+
      (milestones.length ? '<ul class="execution-list">'+milestones.map(row => stageMarkup(row,(usedByStage.get(row.id) || 0)/100)).join('')+'</ul>' : '<p>Este proyecto todavía no tiene hitos.</p>')+
      (manage() ? editor('Nuevo hito','add','<label>Nombre del hito<input name="title" minlength="2" maxlength="160" required></label>'+planFields(null),'Crear hito') : '')+
      (milestones.length && logHours() ? editor('Registrar horas','time','<label>Hito<select name="milestone_id">'+milestones.map(row=>option(row.id,row.title)).join('')+'</select></label>'+
        '<label>Tarea<select name="task_id"><option value="">Trabajo general del proyecto</option>'+taskList.map(row=>option(row.id,row.title)).join('')+'</select></label>'+
        (openTickets.length?'<label>Ticket de soporte<select name="ticket_id"><option value="">Sin ticket</option>'+openTickets.map(t=>option(t.id,t.subject)).join('')+'</select></label>':'')+
        '<label>Fecha de trabajo<input type="date" name="work_date" value="'+today()+'" required></label>'+
        '<label>Horas trabajadas<input type="number" name="hours" min="0.01" max="24" step="0.01" required></label>'+
        '<label>Detalle del trabajo<input name="note" maxlength="500"></label>','Guardar horas') : '')+
      (entries.length ? '<details class="execution-history" '+(keepHistory?'open':'')+'><summary>Partes de horas ('+entries.length+')</summary><ul>'+entries.map(e=>'<li><b>'+formatHours(e.hours)+'</b> · '+esc(fmtDate(e.work_date+'T12:00:00'))+' · '+esc(person(e.user_id))+
        '<small>'+esc(stageNames.get(e.milestone_id) || '')+' · '+esc(e.task_id ? taskNames.get(e.task_id) || 'Tarea vinculada' : 'Trabajo general')+'</small>'+
        (e.ticket_id?'<small>Soporte · '+esc(tickets.find(t=>t.id===e.ticket_id)?.subject||'Ticket vinculado')+'</small>':'')+
        (e.note ? '<span>'+esc(e.note)+'</span>' : '')+reviewMarkup(e)+'</li>').join('')+'</ul></details>' : '<p>Sin partes de horas registrados.</p>')+
      '<p role="status" tabindex="-1" class="execution-status">'+esc(message)+'</p><div data-project-costs></div>';
    const panel=root.querySelector('[data-project-costs]');
    mountCosts(panel,app,project,entries,today,milestones);
    if(financial&&panel.firstElementChild){
      root.prepend(panel);
      panel.firstElementChild.open=true;
    }
    if (message) root.querySelector('[role=status]').focus();
  }
  async function refresh(message = '') {
    try {
      const result = await readExecution(app,org,project.id);
      if (!current()) return;
      milestones = result.milestones;
      entries = result.entries;
      render(message);
    } catch {
      if (current()) root.innerHTML = '<h3>Hitos y horas</h3><p role="alert">No se pudieron cargar los hitos y las horas.</p><button type="button" class="mini-btn" data-retry>Volver a cargar</button>';
    }
  }
  async function review(decision,id,fields,control){
    const entry=entries.find(e=>e.id===id),correcting=decision==='resubmit';
    if(!current()||busy||!entry)return;
    if(correcting?(!canCorrect(entry)||entry.review_state!=='returned'):
      (!canReview(entry)||(entry.review_state||'pending')!=='pending'))return;
    const history=entry.review_history||[];
    const payload={company:org,entry_id:id,expected_revision:history.length,decision};
    const event={actor:user,at:new Date().toISOString(),action:decision};
    let next='approved';
    const status=root.querySelector('[role=status]');
    if(correcting){
      const hours=Number(fields.hours),note=fields.note.trim();
      if(!note||!(hours>0&&hours<=24)||!fields.work_date){status.textContent='Revisá la fecha, las horas y el detalle.';return}
      Object.assign(payload,{corrected_hours:hours,corrected_note:note,corrected_date:fields.work_date});
      Object.assign(event,{hours:entry.hours,note:entry.note,work_date:entry.work_date});
      next='pending';
    }else if(decision==='return'){
      if(fields.reason.trim().length<3){status.textContent='Indicá el motivo de devolución.';return}
      payload.reason=event.reason=fields.reason.trim();
      next='returned';
    }else if(decision!=='approve'||!confirm('¿Aprobar '+formatHours(entry.hours)+' de '+person(entry.user_id)+'? El parte quedará cerrado.'))return;
    busy=true;control.disabled=true;keepHistory=true;
    try{
      if(app.mode==='demo'){
        const previous={...entry},costs=app.data.project_time_costs??=[],length=costs.length;
        if(correcting)Object.assign(entry,{hours:payload.corrected_hours,note:payload.corrected_note,work_date:payload.corrected_date});
        entry.review_state=next;
        entry.review_history=[...history,event];
        try{
          if(next==='approved')priceDemo(app.data,org);
          app.saveDemo();
        }catch(error){
          Object.assign(entry,previous,{review_state:previous.review_state,review_history:previous.review_history});
          costs.length=length;throw error;
        }
      }else{
        const {error}=await app.supabase.rpc('review_project_time',payload);
        if(error)throw error;
        if(entry.ticket_id&&next==='approved'&&current())await app.reload();
      }
      if(current())await refresh('Parte actualizado. '+states[next]+'.');
    }catch{
      if(current())await refresh('No se confirmó el cambio. Revisá el estado actual y tus permisos.');
    }finally{busy=false;control.disabled=false}
  }
  async function save(kind, id, fields, control, requestId) {
    if(kind==='return'||kind==='resubmit')return review(kind,id,fields,control);
    if (busy || !current() || !(kind === 'time' ? logHours() : manage())) return;
    const stage = milestones.find(row => row.id === id);
    if (['plan','accept'].includes(kind) && (!stage || stage.accepted_at)) return;
    const base = {organization_id: org, project_id: project.id};
    const plan = {responsible_id: fields.responsible_id || null, due_date: fields.due_date || null};
    let values, message;
    switch (kind) {
      case 'add':
        if (fields.title.trim().length < 2) {root.querySelector('[role=status]').textContent='Ingresá un nombre de al menos dos caracteres.'; return;}
        values = {...base, ...plan, id: requestId, title: fields.title.trim()};
        message = 'Hito creado.'; break;
      case 'time':
        values = {...base, id: requestId, milestone_id: fields.milestone_id, task_id: fields.task_id || null, work_date: fields.work_date,
          hours: Number(fields.hours), note: fields.note.trim()};
        if (!milestones.some(row=>row.id===values.milestone_id) || (values.task_id && !tasks().some(row=>row.id===values.task_id)) ||
            !(values.hours > 0 && values.hours <= 24)) return;
        if(fields.ticket_id){
          if(!app.hasPermission('tasks.write')||!app.data.tickets?.some(t=>sameProject(t,project)&&t.id===fields.ticket_id&&t.status!=='resolved'))return;
          values.ticket_id=fields.ticket_id;
        }
        message = 'Horas registradas.'; break;
      case 'plan': values = plan; message = 'Entrega actualizada.'; break;
      case 'accept': values = {accepted_at: new Date().toISOString()}; message = 'Hito aceptado.'; break;
      default: return;
    }
    busy = true; control.disabled = true;
    try {
      if (app.mode === 'demo') {
        if (kind === 'add') app.data.projectMilestones.push({...values,sold_hours:0,created_at:new Date().toISOString()});
        else if (kind === 'time') app.data.projectTimeEntries.push({...values,user_id:user});
        else Object.assign(stage,values,kind==='accept' ? {accepted_by:user} : {});
        app.saveDemo();
      } else {
        const table = app.supabase.from(kind === 'time' ? 'project_time_entries' : 'project_milestones');
        if (kind === 'time' || kind === 'add') {
          const {error} = await table.insert(values);
          if (error) {
            if (error.code !== '23505') throw error;
            const {data: existing} = await table.select('*').eq('id', requestId).eq('organization_id',org).eq('project_id',project.id).maybeSingle();
            if (!existing || !Object.entries(values).every(([key,value])=>existing[key]===value)) throw error;
          }
        } else {
          const {error} = await table.update(values).eq('organization_id',org).eq('project_id',project.id).eq('id',id).is('accepted_at',null).select('id').single();
          if (error) throw error;
        }
      }
      if (current()) await refresh(message);
    } catch {
      if (current()) root.querySelector('[role=status]').textContent = 'No se pudo guardar. Revisá los datos y tus permisos, o volvé a abrir la ficha.';
    } finally { busy = false; control.disabled = false; }
  }
  root.addEventListener('submit',event => {
    event.preventDefault();
    const form = event.target;
    form.dataset.requestId ||= crypto.randomUUID();
    save(form.dataset.kind, form.dataset.id, Object.fromEntries(new FormData(form)), form.querySelector('[type=submit]'), form.dataset.requestId);
  });
  root.addEventListener('click',event => {
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-retry')) refresh();
    if (button?.dataset.approve) review('approve',button.dataset.approve,{},button);
    if (button?.dataset.accept && window.confirm('¿Aceptar la entrega y cerrar la planificación de este hito?')) {
      save('accept',button.dataset.accept,{},button);
    }
  });
  root.innerHTML = '<p role="status">Cargando hitos y horas…</p>';
  refresh();
}

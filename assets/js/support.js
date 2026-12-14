import {mountWorkLog} from './work-records.js?v=20261214z';
import {serviceRules,channels,firstResponse} from './service-rules.js?v=20261214z';
const priorities={urgent:'Urgente',high:'Alta',normal:'Normal'};
const stages={open:'Nuevo',working:'En curso',waiting:'Espera al cliente',resolved:'Resuelto'};
const updates={note:'Nota interna',answer:'Respuesta del equipo',waiting:'Pedir información',customer:'Respuesta del cliente',resolve:'Resolver',reopen:'Reabrir'};
const options=(dict,esc)=>Object.entries(dict).map(([key,value])=>`<option value="${esc(key)}">${esc(value)}</option>`).join('');
const choices=(rows,name,esc)=>options(Object.fromEntries(rows.map(row=>[row.id,row[name]])),esc);
const hours=n=>Number(n).toLocaleString('es-AR',{maximumFractionDigits:2})+' h';
export const canSupport=app=>!app.data.industry?.paused_modules?.includes('support')&&app.hasPermission('clients.view')&&app.hasPermission('tasks.view');
const short=day=>day.split('-').reverse().join('/');

export function usageRows(app){
  const data=app.data,org=app.activeOrganization.id;
  if(!canSupport(app)||!app.hasPermission('projects.view')||!app.hasPermission('billing.view'))return [];
  if(app.mode!=='demo')return (data.supportUsage||[]).filter(p=>p.organization_id===org);
  const usage=[];
  for(const period of data.servicePeriods||[]){
    if(period.organization_id!==org||!data.invoices.some(i=>i.id===period.invoice_id&&i.organization_id===org&&
      ['issued','paid','partially_paid','overdue'].includes(i.status)))continue;
    const c=data.contracts.find(row=>row.id===period.contract_id&&row.organization_id===org);
    if(!c)continue;
    const tickets=new Set((data.tickets||[]).filter(t=>t.organization_id===org&&t.contract_id===c.id).map(t=>t.id));
    const used=(data.projectTimeEntries||[]).filter(e=>e.organization_id===org&&tickets.has(e.ticket_id)&&e.review_state==='approved'&&
      e.work_date>=period.starts_on&&e.work_date<=period.ends_on).reduce((sum,e)=>sum+Math.round(e.hours*100),0);
    usage.push({...period,client_id:c.client_id,hours_included:c.hours_included,used_hours:used/100});
  }
  return usage;
}

export function clientSupport(app,ids){
  if(!canSupport(app))return '';
  const {esc}=app.format,org=app.activeOrganization.id;
  if(app.data.supportUnavailable)return '<section>Soporte sin datos completos.</section>';
  const active=(app.data.tickets||[]).filter(t=>t.organization_id===org&&ids.has(t.client_id)&&t.status!=='resolved');
  const periods=usageRows(app).filter(p=>ids.has(p.client_id)).sort((a,b)=>b.starts_on.localeCompare(a.starts_on));
  return `<section data-support-summary><span class="eyebrow">MESA DE AYUDA</span>
    <h3>Tickets abiertos · ${active.length}</h3>${active.slice(0,5).map(t=>`<p>${esc(t.subject)} · ${stages[t.status]}</p>`).join('')}
    ${periods.length?`<details><summary>Bolsas de horas · ${periods.length}</summary>${periods.map(p=>{
      const used=Number(p.used_hours),limit=Number(p.hours_included);
      return `<p><b>${esc(app.data.contracts.find(c=>c.id===p.contract_id)?.service||'Abono')}</b> · ${short(p.starts_on)} al ${short(p.ends_on)}<br>
        Cubiertas ${hours(Math.min(used,limit))} de ${hours(limit)} · Disponibles ${hours(Math.max(0,limit-used))}
        ${used>limit?' · Excedente por aprobar '+hours(used-limit):''}</p>`;
    }).join('')}</details>`:''}</section>`;
}

export function clearSupport(){
  const panel=document.getElementById('supportView');
  panel.querySelector('dialog')?.close();
  panel.replaceChildren();
}

export function renderSupport(app){
  const root=document.getElementById('supportView'),store=app.data,org=app.activeOrganization;
  if(!org||!canSupport(app)||app.activeView!=='support')return clearSupport();
  const user=app.currentUser.id,scope=org.id+'/'+user,{esc,fmtDateTime}=app.format;
  const same=root.dataset.scope===scope,prior=same?root.querySelector('[data-filter]')?.value:null;
  const term=same?root.querySelector('[data-find]')?.value:'';
  if(same&&root.querySelector('dialog[open]')&&app.hasPermission('tasks.write')&&!store.supportUnavailable)return;
  clearSupport();
  root.dataset.scope=scope;
  if(store.supportUnavailable){root.innerHTML='<p role="alert">No se pudo consultar la mesa de ayuda. Actualizá la página.</p>';return}
  const own=row=>row.organization_id===org.id;
  const tickets=(store.tickets||[]).filter(own).sort((a,b)=>a.target_on.localeCompare(b.target_on));
  const clients=store.clients.filter(own),projects=app.hasPermission('projects.view')&&!store.industry?.paused_modules?.includes('projects')?store.projects.filter(own):[];
  const client=t=>clients.find(c=>c.id===t.client_id)?.business_name||'Cliente anterior';
  const profile=id=>store.profiles.find(p=>p.id===id)?.full_name||'Usuario anterior';
  const team=store.profiles.filter(p=>p.active&&store.organizationMemberships.some(m=>m.user_id===p.id&&m.active&&(!m.organization_id||own(m))));
  const write=app.hasPermission('tasks.write'),find=q=>root.querySelector(q);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
  const rules=serviceRules(org);
  const next=t=>t.status==='resolved'?'Cerrado':t.status==='waiting'?'Revisar respuesta del cliente':t.first_response_at?'Confirmar solución':'Responder al cliente';
  const late=t=>t.status!=='resolved'&&t.target_on<today;
  const queue=tickets.filter(t=>t.status!=='resolved');
  root.innerHTML=`<div class="page-toolbar"><div><span class="eyebrow">ATENCIÓN AL CLIENTE</span><h2 class="page-subtitle">Bandeja de soporte</h2></div>
    ${write?'<button class="btn btn-primary" type="button" data-create>+ Nuevo ticket</button>':''}</div>
    <div class="desk-counts">${[['Abiertos',queue.length],['Sin respuesta',queue.filter(t=>!t.first_response_at).length],
      ['Esperando al cliente',queue.filter(t=>t.status==='waiting').length],['Fuera de plazo',queue.filter(late).length]]
      .map(([label,n])=>`<div class="panel"><small>${label}</small><b>${n}</b></div>`).join('')}</div>
    <section class="panel contracts">
      <div class="contract-head"><h2>Tickets</h2><div class="contract-actions">
        <input type="search" aria-label="Buscar ticket" data-find placeholder="Cliente, asunto o categoría">
        <select data-filter aria-label="Filtrar tickets">${options({active:'Abiertos',mine:'Asignados a mí',late:'Fuera de plazo',...stages,all:'Todos'},esc)}</select>
      </div></div><div class="contract-list"></div>
    </section><dialog class="staff staff-editor contract-editor" aria-labelledby="desk-title"></dialog>`;
  const filter=find('[data-filter]'),search=find('[data-find]'),list=find('.contract-list'),dlg=find('dialog');
  filter.value=prior||'active';search.value=term||'';
  const live=()=>dlg.isConnected&&org.id===app.activeOrganization?.id&&user===app.currentUser?.id&&canSupport(app);
  function draw(){
    const visible=tickets.filter(t=>(filter.value==='all'||(filter.value==='mine'&&t.assigned_to===user&&t.status!=='resolved')||
      (filter.value==='active'&&t.status!=='resolved')||(filter.value==='late'&&late(t))||filter.value===t.status)&&
      (client(t)+' '+t.subject+' '+(t.category||'')+' '+profile(t.assigned_to)).toLowerCase().includes(search.value.trim().toLowerCase()));
    list.innerHTML=visible.map(t=>`<article>
      <div><b>${esc(t.subject)}</b><small>${esc(client(t))} · ${esc(t.category||'Consulta')}</small>
        <span class="work-next">${next(t)}</span></div>
      <div><span data-state="${late(t)?'due':'review'}">${stages[t.status]}</span><small>${esc(profile(t.assigned_to))}</small></div>
      <div><b>${priorities[t.priority]}</b><small>${late(t)?'Fuera de plazo':'Objetivo'} · ${short(t.target_on)}</small><small class="work-sla">${firstResponse(app,t)}</small></div>
      <button class="btn btn-secondary" type="button" data-ticket="${esc(t.id)}">Ver ticket</button></article>`).join('')||
      '<p class="contract-empty">No hay tickets para esta selección.</p>';
  }
  search.oninput=filter.onchange=draw;draw();
  function modal(title,html){
    dlg.innerHTML=`<div class="staff-form"><div class="staff-head"><h2 id="desk-title">${esc(title)}</h2>
      <button type="button" class="btn btn-secondary" data-close>Cerrar</button></div>${html}<div role="alert"></div></div>`;
    dlg.querySelector('[data-close]').onclick=()=>dlg.close();
    dlg.onclose=()=>{if(live()&&!dlg.open)renderSupport(app)};
    dlg.showModal();
  }
  const fail=message=>{dlg.querySelector('[role=alert]').textContent=message};
  async function save(local,remote){
    if(!live()||dlg.inert||!dlg.open||!app.hasPermission('tasks.write'))return;
    dlg.inert=true;
    try{
      if(app.mode==='demo'){
        const backup=structuredClone([store.tickets||[],store.supportMessages||[]]);
        try{local();app.saveDemo()}catch(error){[store.tickets,store.supportMessages]=backup;throw error}
      }else{
        const {data,error}=await remote();
        if(error||!data)throw error||Error('stale');
        if(!live())return;
        await app.reload();
      }
      if(live()){dlg.close();renderSupport(app);app.notify('Ticket actualizado.')}
    }catch{if(live())fail('No se confirmó el cambio. Revisá el ticket y los permisos antes de reintentar.')}
    finally{dlg.inert=false}
  }
  const assignFields=`<label>Responsable<select required name="assigned_to">${choices(team,'full_name',esc)}</select></label>
    <label>Prioridad<select name="priority">${options(priorities,esc)}</select></label>
    <label>Fecha objetivo<input required type="date" name="target_on" value="${today}"></label>`;
  if(write)find('[data-create]').onclick=()=>{
    const active=clients.filter(c=>c.status==='active');
    if(!active.length){
      modal('Nuevo ticket','<p>Necesitás un cliente activo para registrar una consulta.</p><button class="btn btn-primary" data-clients>Ir a Clientes</button>');
      dlg.querySelector('[data-clients]').onclick=()=>{dlg.close();app.setView('clients')};
      return;
    }
    modal('Nuevo ticket',`<form class="contract-grid">
      <label>Cliente<select name="client_id" required>${choices(active,'business_name',esc)}</select></label>
      <label>Proyecto<select name="project_id"></select></label>
      <label class="wide">Abono opcional<select name="contract_id"></select></label>
      <label>Categoría<select name="category">${rules.categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>
      <label>Canal<select name="channel">${options(channels,esc)}</select></label>
      <label class="wide">Asunto<input name="subject" required minlength="3" maxlength="140"></label>
      <label class="wide">Descripción<textarea name="description" rows="3" required minlength="3" maxlength="3000"></textarea></label>
      ${assignFields}<button type="submit" class="btn btn-primary">Crear ticket</button></form>`);
    const form=dlg.querySelector('form'),fields=form.elements;
    fields.priority.value=app.data.industry?.ticket_priority||'normal';
    fields.project_id.onchange=()=>{
      const eligible=(store.contracts||[]).filter(c=>own(c)&&c.active&&c.client_id===fields.client_id.value&&
        fields.project_id.value&&(!c.project_id||c.project_id===fields.project_id.value));
      fields.contract_id.innerHTML='<option value="">Sin abono</option>'+choices(eligible,'service',esc);
      fields.contract_id.closest('label').hidden=!eligible.length;
    };
    fields.client_id.onchange=()=>{
      fields.project_id.innerHTML='<option value="">Sin proyecto</option>'+choices(projects.filter(p=>p.client_id===fields.client_id.value),'name',esc);
      fields.project_id.onchange();
    };
    fields.client_id.onchange();
    form.onsubmit=e=>{
      e.preventDefault();
      const row=Object.fromEntries(new FormData(form));
      row.organization_id=org.id;row.contract_id||=null;row.project_id||=null;
      row.subject=row.subject.trim();row.description=row.description.trim();
      if(row.subject.length<3||row.description.length<3)return fail('Completá el asunto y la descripción.');
      filter.value='active';search.value='';
      save(()=>{(store.tickets??=[]).push({...row,revision:1,id:crypto.randomUUID(),status:'open',created_at:new Date().toISOString(),created_by:user})},
        ()=>app.supabase.from('support_tickets').insert(row).select('id').single());
    };
  };
  list.onclick=e=>{
    const id=e.target.closest('[data-ticket]')?.dataset.ticket,t=tickets.find(t=>t.id===id);
    if(!t||!live())return;
    const history=(store.supportMessages||[]).filter(m=>own(m)&&m.ticket_id===id).sort((a,b)=>a.revision-b.revision);
    const choicesForTicket=t.status==='resolved'?{reopen:updates.reopen}:Object.fromEntries(Object.entries(updates).filter(([k])=>k!=='reopen'));
    modal(t.subject,`<div class="contract-summary"><b>${esc(client(t))} · ${stages[t.status]}</b>
      <div class="work-badges"><span>${esc(t.category||'Consulta')}</span><span>${esc(channels[t.channel]||'Otro')}</span>
        <span>${next(t)}</span></div>
      <p>${esc(t.description)}</p><strong>${firstResponse(app,t)} · Objetivo de primera respuesta ${rules.hours} h</strong>
      <small>Creación · ${esc(fmtDateTime(t.created_at))} · ${esc(profile(t.created_by))}</small><br>
      <small>Primera respuesta · ${t.first_response_at?esc(fmtDateTime(t.first_response_at)):'Pendiente'}</small>
      ${t.resolved_at?`<p>Resolución · ${esc(fmtDateTime(t.resolved_at))}</p>`:''}
      ${t.project_id?`<p>Proyecto · ${esc(projects.find(p=>p.id===t.project_id)?.name||'Vinculado')}</p><small>Registrá las horas desde el proyecto y seleccioná este ticket.</small>`:''}</div>
      ${write&&t.status!=='resolved'?`<details><summary>Responsable, prioridad y plazo</summary><form data-assign class="contract-grid">${assignFields}
        <button class="btn btn-secondary" type="submit">Actualizar</button></form></details>`:''}
      <div class="work-tabs" role="group" aria-label="Secciones del ticket">
        <button type="button" data-pane="activity" aria-pressed="true">Movimientos</button>
        <button type="button" data-pane="team" aria-pressed="false">Equipo y archivos</button>
        ${write&&t.status!=='resolved'?'<button type="button" data-pane="portal" aria-pressed="false">Responder al cliente</button>':''}
      </div>
      <section data-part="activity"><div class="staff-items">${history.map(m=>`<article><b>${m.portal_visible?'Compartido en el portal':updates[m.kind]+' · Interno'} · ${esc(profile(m.created_by))}</b>
        <span>${esc(m.message)}</span><small>${esc(fmtDateTime(m.created_at))}</small></article>`).join('')}</div>
      ${write?`<form data-comment class="contract-grid"><label class="wide">Registrar movimiento<select name="kind">${options(choicesForTicket,esc)}</select></label>
        <label class="wide">Detalle<textarea required name="message" maxlength="3000" rows="3"></textarea></label>
        <small class="wide">Registro interno. Las respuestas dejan constancia del contacto realizado por tu equipo.</small>
        <button type="submit" class="btn btn-primary wide">Guardar movimiento</button></form>`:''}</section>
      ${write&&t.status!=='resolved'?`<section data-part="portal" hidden class="work-share"><h3>Respuesta en el portal</h3>
        <form data-portal-reply>
          <p>Esta respuesta será visible para quienes tengan acceso a Soporte en el portal de <b>${esc(client(t))}</b>. No incluye notas, archivos ni correos.</p>
          <label>Texto para el cliente<textarea name="reply" required rows="3" maxlength="3000"></textarea></label>
          <button type="submit" class="btn btn-secondary">Revisar respuesta</button>
          <div hidden data-review><b>Vista previa · ${esc(client(t))}</b><p></p>
            <button type="button" class="btn btn-primary" data-confirm-reply>${app.mode==='demo'?'Simular publicación':'Confirmar publicación'}</button>
          </div>
        </form></section>`:''}
      <section data-work-log data-part="team" hidden></section>`);
    const tabs=dlg.querySelector('.work-tabs');
    tabs.onclick=event=>{
      const tab=event.target.closest('[data-pane]');
      if(!tab)return;
      for(const btn of tabs.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===tab));
      for(const panel of dlg.querySelectorAll('[data-part]'))panel.hidden=panel.dataset.part!==tab.dataset.pane;
      if(tab.dataset.pane!=='portal'&&reply)reply.querySelector('[data-review]').hidden=true;
      if(tabs.getBoundingClientRect().top<dlg.getBoundingClientRect().top)tabs.scrollIntoView({block:'nearest'});
    };
    mountWorkLog(app,dlg.querySelector('[data-work-log]'),'support',t);
    const reply=dlg.querySelector('[data-portal-reply]');
    if(reply){
      const review=reply.querySelector('[data-review]'),field=reply.elements.reply;
      let approved='';
      field.oninput=()=>{review.hidden=true;approved=''};
      reply.onsubmit=event=>{
        event.preventDefault();
        approved=field.value.trim();
        if(!approved)return fail('Completá el mensaje para el cliente.');
        review.querySelector('p').textContent=approved;
        review.hidden=false;
        reply.querySelector('[data-confirm-reply]').focus();
      };
      reply.querySelector('[data-confirm-reply]').onclick=()=>{
        if(!approved||approved!==field.value.trim()||review.hidden||!live())return;
        save(()=>{
          const stamp=new Date().toISOString();
          t.revision++;t.first_response_at||=stamp;t.status='working';
          (store.supportMessages??=[]).push({id:crypto.randomUUID(),organization_id:org.id,created_by:user,
            ticket_id:id,kind:'answer',message:approved,portal_visible:true,created_at:stamp,revision:t.revision});
        },()=>app.supabase.rpc('share_ticket_reply',{company:org.id,ticket:id,expected_revision:t.revision,body:approved}));
      };
    }
    const assignment=dlg.querySelector('[data-assign]');
    if(assignment){
      for(const key of ['priority','assigned_to','target_on'])assignment.elements[key].value=t[key];
      assignment.onsubmit=event=>{
        event.preventDefault();
        const fields=Object.fromEntries(new FormData(assignment));
        save(()=>Object.assign(t,fields,{revision:t.revision+1}),()=>app.supabase.from('support_tickets').update(fields)
          .eq('organization_id',org.id).eq('id',id).eq('revision',t.revision).select('id').single());
      };
    }
    const comment=dlg.querySelector('[data-comment]');
    if(comment)comment.onsubmit=event=>{
      event.preventDefault();
      const kind=comment.elements.kind.value,message=comment.elements.message.value.trim();
      if(!message)return fail('Escribí el detalle del movimiento.');
      if(kind==='resolve'&&!confirm('¿Marcar este ticket como resuelto?'))return;
      save(()=>{
        const stamp=new Date().toISOString();
        t.revision++;
        (store.supportMessages??=[]).push({id:crypto.randomUUID(),organization_id:org.id,created_by:user,
          ticket_id:id,kind,message,created_at:stamp,revision:t.revision});
        if(['answer','waiting','resolve'].includes(kind))t.first_response_at||=stamp;
        t.resolved_at=kind==='resolve'?stamp:null;
        if(kind!=='note')t.status=kind==='resolve'?'resolved':kind==='waiting'?'waiting':'working';
      },()=>app.supabase.rpc('add_support_message',{company:org.id,ticket:id,expected_revision:t.revision,action:kind,body:message}));
    };
  };
}

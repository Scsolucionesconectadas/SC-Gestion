import {mountWorkLog} from './work-records.js?v=20261214za';
import {download,demoBlob} from './task-files.js?v=20261214z';

const permissions={prospects:'crm.view',clients:'clients.view',proposals:'quotes.view'};
const captions={prospects:'Oportunidad',clients:'Cliente',proposals:'Presupuesto'};
const status={borrador:'Borrador',revision:'En revisión',aprobada:'Aprobado',enviada:'Enviado',aceptada:'Aceptado',rechazada:'Rechazado',vencida:'Vencido'};
const sent={draft:'Borrador',queued:'En cola',sent:'Enviado',failed:'Fallido',cancelled:'Cancelado'};
const quoteLabel=q=>(q.document_code||q.title||'Presupuesto')+' · v'+(q.version||1);
export const alertDays=org=>Math.min(60,Math.max(1,Number(org?.settings?.quotes?.alert_days)||7));
const byCompany=(app,key)=>(app.data[key]||[]).filter(row=>row.organization_id===app.activeOrganization?.id);

// Keep each opportunity's full history when the client already existed and no project was opened.
export function linkedProspects(app,family,projects){
  const ids=new Set(family.map(c=>c.id)),sources=new Set(family.map(c=>c.source_proposal_id).filter(Boolean));
  const linked=new Set(family.map(c=>c.source_prospect_id).filter(Boolean));
  for(const p of projects)if(p.prospect_id)linked.add(p.prospect_id);
  if(app.hasPermission('quotes.view'))for(const q of byCompany(app,'proposals')){
    if((ids.has(q.converted_client_id)||sources.has(q.id))&&q.prospect_id)linked.add(q.prospect_id);
  }
  return linked;
}

export function filterSales(app,root,items,daysFromToday,render){
  if(!app.hasPermission('quotes.view')){
    root.hidden=true;root.replaceChildren();delete root.dataset.filter;return items;
  }
  root.hidden=false;
  const org=app.activeOrganization,days=alertDays(org);
  const latest=new Map(),states=new Map();
  for(const row of byCompany(app,'proposals')){
    const key=row.prospect_id+'/'+(row.document_code||row.id);
    if(!latest.has(key)||Number(latest.get(key).version)<Number(row.version))latest.set(key,row);
  }
  for(const q of latest.values()){
    const flags=states.get(q.prospect_id)||new Set();
    const remaining=daysFromToday(q.valid_until);
    if(q.status==='aceptada'&&!q.converted_client_id)flags.add('convert');
    if(q.status==='vencida')flags.add('expired');
    if(['enviada','aprobada'].includes(q.status)&&q.valid_until&&remaining<=days)flags.add(remaining<0?'expired':'due');
    states.set(q.prospect_id,flags);
  }
  const choices={all:'Todas',none:'Sin presupuesto',due:'Vencen en '+days+' días',expired:'Vencido',convert:'Para convertir'};
  const matches=(item,key)=>key==='all'||(key==='none'?!states.has(item.id):states.get(item.id)?.has(key));
  const current=Object.hasOwn(choices,root.dataset.filter)?root.dataset.filter:'all';
  root.innerHTML='<span>Presupuestos</span>'+Object.entries(choices).map(([key,label])=>
    `<button type="button" aria-pressed="${current===key}" data-sales-filter="${key}">${label} <b>${items.filter(p=>matches(p,key)).length}</b></button>`).join('');
  root.onclick=event=>{
    const key=event.target.closest('[data-sales-filter]')?.dataset.salesFilter;
    if(!key)return;
    root.dataset.filter=key;render();root.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  };
  return current==='all'?items:items.filter(p=>matches(p,current));
}

function recordsFor(app,area,source){
  const visible=key=>app.hasPermission(permissions[key])?byCompany(app,key):[];
  const leads=visible('prospects'),clients=visible('clients'),quotes=visible('proposals');
  const family=area==='clients'?clients.filter(c=>c.id===source.id||c.merged_into_id===source.id):[];
  const familyIds=new Set(family.map(c=>c.id));
  const projects=app.hasPermission('projects.view')?byCompany(app,'projects').filter(p=>familyIds.has(p.client_id)):[];
  const leadIds=area==='clients'?linkedProspects(app,family,projects):new Set([area==='proposals'?source.prospect_id:source.id]);
  const proposals=quotes.filter(q=>leadIds.has(q.prospect_id)||familyIds.has(q.converted_client_id));
  const clientIds=new Set([...familyIds,...proposals.map(q=>q.converted_client_id).filter(Boolean)]);
  const records=[{area,row:source}];
  for(const [area,rows] of [['clients',clients.filter(c=>clientIds.has(c.id))],['prospects',leads.filter(p=>leadIds.has(p.id))],['proposals',proposals]]){
    for(const row of rows)if(!records.some(r=>r.area===area&&r.row.id===row.id))records.push({area,row});
  }
  return records;
}

function eventsFor(app,records){
  const visible=(key,id)=>records.some(r=>r.area===key&&r.row.id===id);
  const events=[],add=(date,kind,title,text)=>events.push({date,kind,title,text});
  for(const i of byCompany(app,'interactions'))if(visible('prospects',i.prospect_id))
    add(i.happened_at||i.created_at,'Contacto',i.result||i.type,i.notes||i.next_action);
  for(const i of byCompany(app,'meetings'))if(visible('prospects',i.prospect_id))
    add(i.starts_at,'Reunión',i.title||'Reunión',i.status);
  for(const i of byCompany(app,'prospectStageHistory'))if(visible('prospects',i.prospect_id))
    add(i.changed_at,'Etapa',[i.from_status,i.to_status].filter(Boolean).join(' → '),i.reason);
  for(const {area,row} of records){
    if(area==='proposals'){
      add(row.updated_at||row.created_at,'Presupuesto',quoteLabel(row),status[row.status]||row.status);
      if(row.converted_at)add(row.converted_at,'Cliente','Conversión registrada',quoteLabel(row));
    }
    if(area==='prospects'&&row.next_followup)add(row.next_followup,'Seguimiento',row.next_action||'Definir próxima acción',row.business_name);
  }
  if(app.hasPermission('communications.send'))for(const mail of byCompany(app,'emailMessages')){
    const key={prospect:'prospects',proposal:'proposals',client:'clients'}[mail.related_type];
    if(visible(key,mail.related_id))events.push({date:mail.sent_at||mail.created_at,kind:'Correo',title:mail.subject,
      text:[sent[mail.status],mail.quote_version?'v'+mail.quote_version:'',...(mail.to_addresses||[])].filter(Boolean).join(' · '),mail});
  }
  return events.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}

export function openSales(app,area,id,tab='history'){
  const org=app.activeOrganization?.id,user=app.currentUser?.id;
  const active=()=>org&&user&&app.activeOrganization?.id===org&&app.currentUser?.id===user;
  const source=byCompany(app,area).find(row=>row.id===id);
  if(!active()||!source||!app.hasPermission(permissions[area]))return;
  const {esc,fmtDateTime,fmtDate,money}=app.format;
  const records=recordsFor(app,area,source),events=eventsFor(app,records);
  const title=(area,row)=>area==='proposals'?quoteLabel(row):row.business_name;
  const dialog=document.createElement('dialog');
  dialog.className='work-dialog sales-file';dialog.setAttribute('aria-labelledby','salesTitle');
  dialog.innerHTML=`<header><div><span class="eyebrow">${captions[area]} · Actividad comercial</span>
    <h2 id="salesTitle">${esc(title(area,source))}</h2></div>
    <button type="button" class="btn btn-secondary" data-exit>Cerrar</button></header>
    <div class="work-body"><div class="work-tabs">${Object.entries({history:'Recorrido',quotes:'Presupuestos',team:'Equipo y archivos'}).filter(([k])=>k!=='quotes'||app.hasPermission('quotes.view')).map(([k,v])=>
      `<button type="button" data-sales-tab="${k}">${v}</button>`).join('')}</div>
      <div data-sales-body></div></div>`;
  const content=dialog.querySelector('[data-sales-body]');
  const valid=()=>active()&&records.every(({area,row})=>app.hasPermission(permissions[area])&&byCompany(app,area).some(r=>r.id===row.id))
    &&(!events.some(e=>e.mail)||app.hasPermission('communications.send'));
  const guard=()=>{if(!valid())dialog.close()};
  const date=d=>!d?'Sin fecha':d.length===10?fmtDate(d):fmtDateTime(d);
  function draw(key,selected=0){
    if(!valid())return dialog.close();
    dialog.querySelectorAll('[data-sales-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.salesTab===key)));
    content.closest('.work-body').scrollTop=0;
    if(key==='team'){
      content.innerHTML=`<div class="sales-scope" aria-label="Elegí la ficha para la nota">${records.map(({area,row},i)=>
        `<button type="button" data-log-at="${i}" aria-pressed="${selected===i}"><small>${captions[area]}</small>${esc(title(area,row))}</button>`).join('')}</div><section></section>`;
      const record=records[selected];
      mountWorkLog(app,content.querySelector('section'),record.area,record.row);
      return;
    }
    if(key==='quotes'){
      content.innerHTML=records.map(({area,row},i)=>{
        if(area!=='proposals')return '';
        const mails=events.filter(e=>e.mail?.related_type==='proposal'&&e.mail.related_id===row.id);
        return `<article class="sales-version"><div><strong>${esc(quoteLabel(row))}</strong>
          <p>${esc(row.project_name||row.title)} · ${esc(status[row.status]||row.status)}</p>
          <small>Vigencia hasta ${row.valid_until?fmtDate(row.valid_until):'sin definir'}</small></div>
          <div><b>${esc(row.currency||'ARS')} ${esc(money(row.amount,row.currency))}</b>
          <button type="button" class="mini-btn" data-log-at="${i}">Notas de esta versión</button></div>
          ${mails.map(e=>`<small>${esc(e.text)} · ${date(e.date)} · ${e.mail.attachment_paths?.length||0} PDF</small>`).join('')}</article>`;
      }).join('')||'<p class="sales-empty">Todavía no hay presupuestos vinculados.</p>';
      return;
    }
    content.innerHTML=`<p class="sales-caption">Actividad de los registros vinculados. Los archivos privados quedan en Equipo y archivos.</p>`+
      (events.map((e,index)=>`<article class="sales-event"><div><small>${esc(e.kind)}</small><time>${date(e.date)}</time></div>
       <section><strong>${esc(e.title||'Sin título')}</strong><p>${esc(e.text||'')}</p>
       ${e.mail?.quote_version?(e.mail.attachment_paths||[]).map((path,k)=>`<button class="mini-btn" type="button" data-file-at="${index}" data-file-index="${k}">PDF · ${esc(path.split('/').pop())}</button>`).join(''):''}</section></article>`).join('')||
       '<p class="sales-empty">Acá vas a ver contactos, cambios de etapa, propuestas y correos vinculados.</p>')+'<p role="status"></p>';
  }
  dialog.onclick=async event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-exit')||!valid())return dialog.close();
    if(b.dataset.salesTab)return draw(b.dataset.salesTab);
    if(b.dataset.logAt!=null)return draw('team',Number(b.dataset.logAt));
    if(b.dataset.fileAt==null)return;
    const path=events[b.dataset.fileAt].mail.attachment_paths[b.dataset.fileIndex];
    b.disabled=true;
    try{
      const blob=app.mode==='demo'?await demoBlob('sales-mail/'+path):(await app.supabase.storage.from('sales-mail').download(path)).data;
      if(!blob)throw Error();
      if(b.isConnected&&valid())download(blob,path.split('/').pop());
    }catch{if(b.isConnected)content.querySelector('[role=status]').textContent='No pudimos recuperar este PDF. Revisá tu acceso.'}
    finally{b.disabled=false}
  };
  dialog.onclose=()=>{window.removeEventListener('sc:workspace',guard);dialog.remove()};
  window.addEventListener('sc:workspace',guard);
  document.body.append(dialog);dialog.showModal();draw(tab);
}

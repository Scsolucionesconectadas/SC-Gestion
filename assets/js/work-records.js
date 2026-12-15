import {allowed} from './industries.js';
import {viewAllowed} from './module-store.js?v=20261214k';
import {serviceRules,deliveryLabels,reportReady} from './service-rules.js?v=20261214z';
import {mentionPicker,mentionedUsers} from './task-collaboration.js?v=20261214zb';
import {checkFile,demoBlob,download} from './task-files.js?v=20261214z';

import {filing,fileOptions,describeFile,stampDemo,decide} from './document-review.js';
import {records,canReadRecord} from './record-rules.js';

const relation={clients:'client_id',prospects:'prospect_id',proposals:'proposal_id',orders:'job_id',projects:'project_id',support:'ticket_id'};
const bucket='work-evidence';
function access(app,area,target,write){
  if(!app.currentUser||app.activeOrganization?.id!==target.organization_id)return false;
  if(records[area])return canReadRecord(app,area,target,write);
  if(area==='orders')return allowed(app,area,write?'write':'view')&&target.kind==='orders'&&
    (!write||!['done','cancelled'].includes(target.status));
  const sales={clients:'clients',prospects:'crm',proposals:'quotes'}[area];
  if(sales)return app.hasPermission(sales+'.view')&&(!write||app.hasPermission(sales+'.write')&&!target.merged_into_id);
  if(!viewAllowed(app,area))return false;
  if(area==='projects')return !write||(app.hasPermission('projects.write')&&target.status!=='cancelled');
  return area==='support'&&(!write||(app.hasPermission('tasks.write')&&target.status!=='resolved'));
}
const path=(area,row)=>[row.organization_id,area,row[records[area]?.field||relation[area]],row.id].join('/');
const demoKey=(area,row)=>bucket+'/'+path(area,row);
const sameRecord=(row,area,target)=>row.organization_id===target.organization_id&&row[records[area]?.field||relation[area]]===target.id;

export function showOrderLog(app,job,container,button){
  if(!access(app,'orders',job,false))return;
  const dlg=document.createElement('dialog');
  dlg.className='work-dialog';dlg.setAttribute('aria-labelledby','orderTitle');
  const {esc,fmtDateTime}=app.format;
  dlg.innerHTML=`<header><div><span class="eyebrow">ORDEN DE TRABAJO</span><h2 id="orderTitle">${esc(job.title)}</h2></div>
    <button type="button" class="btn btn-secondary">Cerrar</button></header>
    <div class="work-body"><p>${esc(job.resource)} · ${esc(fmtDateTime(job.starts_at))} · ${Number(job.minutes)} min previstos</p><section></section></div>`;
  container.append(dlg);
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclose=()=>{dlg.remove();if(button.isConnected)button.focus()};
  dlg.showModal();
  mountWorkLog(app,dlg.querySelector('section'),'orders',job);
}

export function mountWorkLog(app,root,area,target){
  if(!access(app,area,target,false))return;
  const user=app.currentUser.id,org=target.organization_id,demo=app.mode==='demo',field=records[area]?.field||relation[area];
  const table=records[area]?'record_notes':'work_entries';
  const {esc,fmtDateTime}=app.format;
  const work=app.activeOrganization.settings?.work;
  const rules=serviceRules(app.activeOrganization);
  const order=area==='orders',report=order&&['started','ready'].includes(target.status);
  const live=(write=false)=>root.isConnected&&app.currentUser?.id===user&&access(app,area,target,write)&&
    (!root.closest('dialog')||root.closest('dialog').open);
  const label=order?'Parte de servicio y notas':'Notas del equipo';
  root.classList.add('work-log');
  root.innerHTML=`<div class="work-title"><div><h3>${label}</h3><small>Solo para el equipo con acceso a este registro.</small></div>
      <button class="mini-btn" type="button" data-refresh-log>Actualizar</button></div>
    ${order?`<div class="work-rule"><strong>${deliveryLabels[rules.delivery]}</strong><span data-progress></span></div>`:''}
    <div data-timeline></div>
    <button type="button" data-more-work class="mini-btn" hidden>Ver registros anteriores</button>
    ${live(true)?`<form class="work-form">
      ${report?`<fieldset class="work-kind"><legend>Tipo de registro</legend>
        <label><input type="radio" name="kind" value="report" checked>Parte de servicio</label>
        <label><input type="radio" name="kind" value="note">Nota interna</label></fieldset>`:''}
      ${order&&!report?'<small>Iniciá el trabajo para registrar un parte.</small>':''}
      <label for="${area}WorkText" data-caption>Nota interna</label>
      <textarea id="${area}WorkText" name="body" required maxlength="3000" rows="3" placeholder="Escribí una actualización. Usá @ para mencionar."></textarea>
      ${report?`<fieldset data-report-fields>
        <legend>Datos de la visita</legend>
        <label>Tiempo real en minutos<input type="number" name="minutes" min="1" max="1440" required></label>
        <label>Conformidad registrada por<input type="text" name="signed_by" minlength="2" maxlength="100" placeholder="Nombre del cliente o receptor"></label>
        <label>Materiales y cantidades<input type="text" name="supplies" maxlength="500" placeholder="Ej. 2 conectores y 3 m de cable"></label>
        <small>Consigná el nombre solo si hubo conformidad. El registro es informativo y no descuenta stock ni factura horas.</small>
      </fieldset>`:''}
      ${filing(area)?fileOptions(area,work):''}
      <div class="work-actions">
        <label class="btn btn-secondary">Adjuntar foto o PDF<input type="file" name="proof" accept="image/png,image/jpeg,image/webp,application/pdf"></label>
        <small data-filename>Hasta 15 MB · Imágenes hasta 24 MP</small>
        <button type="button" class="mini-btn" data-clear-file hidden>Quitar</button>
        <button class="btn btn-primary" type="submit">Guardar nota</button>
      </div></form>`:'<p>Registro de solo lectura.</p>'}
    <p role="status" aria-live="polite"></p>`;
  const find=q=>root.querySelector(q),timeline=find('[data-timeline]'),form=find('form'),msg=find('[role=status]');
  const more=find('[data-more-work]'),pageSize=100;
  let entries=[],busy=false,ready=false;
  const owner=id=>app.data.profiles.find(p=>p.id===id)?.full_name||'Integrante anterior';
  function draw(){
    if(!live())return;
    if(order){
      const reports=entries.filter(e=>e.kind==='report');
      const minutes=reports.reduce((sum,e)=>sum+Number(e.minutes),0);
      const status=reportReady(rules.delivery,reports)?'Requisito cubierto':
        more.hidden?'Falta completar el requisito de entrega':'Revisá los registros anteriores';
      find('[data-progress]').textContent=(more.hidden?'':'Parcial · ')+reports.length+
        (reports.length===1?' parte · ':' partes · ')+minutes+' min reales · '+status;
    }
    timeline.innerHTML=entries.map(row=>`<article class="work-event">
      <div><strong>${row.kind==='report'?'Parte de servicio':'Nota interna'}</strong>
        <small>${esc(owner(row.created_by))} · ${esc(fmtDateTime(row.created_at))}</small></div>
      <p>${esc(row.body)}</p>
      ${row.kind==='report'?`<div class="work-data"><b>${Number(row.minutes)} min</b>
        ${row.supplies?`<span>Materiales · ${esc(row.supplies)}</span>`:''}
        <span>${row.signed_by?'Conformidad · '+esc(row.signed_by):'Sin conformidad registrada'}</span></div>`:''}
      ${row.kind==='report'?`<button type="button" class="mini-btn" data-visit-pdf="${esc(row.id)}">Descargar parte en PDF</button>`:''}
      ${describeFile(app,area,row,owner)}
      ${row.file_name&&!row.revoked_at?`<button class="mini-btn" type="button" data-proof="${esc(row.id)}">${row.file_type==='application/pdf'?'Descargar':'Ver imagen'} · ${esc(row.file_name)}</button>`:''}
      </article>`).join('')||'<small>Todavía no hay registros internos.</small>';
  }
  async function refresh(append=false){
    const start=append?entries.length:0;
    let rows;
    if(demo)rows=(app.data.workEntries||[]).filter(x=>sameRecord(x,area,target))
      .sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)).slice(start,start+pageSize+1);
    else{
      const query=app.supabase.from(table).select('*').eq('organization_id',org).eq(field,target.id);
      if(append)query.lte('created_at',entries[0].created_at);
      const {data,error}=await query.order('created_at',{ascending:false}).order('id',{ascending:false})
        .range(start,start+pageSize);
      if(error)throw error;
      rows=data;
    }
    if(!live())return;
    more.hidden=rows.length<=pageSize;
    entries=(append?entries:[]).concat(rows.slice(0,pageSize));
    ready=true;draw();
    if(!append)timeline.scrollTop=0;
  }
  async function run(job){
    if(!live()||busy)return;
    busy=true;
    if(form)form.inert=true;
    msg.textContent='Procesando…';
    try{
      const result=await job();
      if(live())msg.textContent=result||'';
    }catch{
      if(live()){
        timeline.replaceChildren();more.hidden=true;ready=false;
        msg.textContent=ready?'No se pudo confirmar el cambio. Revisá el estado y actualizá antes de reintentar.':'No se pudo leer el historial. Revisá el acceso y la versión del servidor.';
      }
    }finally{busy=false;if(form)form.inert=!ready}
  }
  async function read(button){
    const row=entries.find(r=>r.id===button.dataset.proof);
    if(!row||!row.file_name||row.revoked_at)return;
    const img=button.parentElement.querySelector('img');
    if(img){img.remove();button.textContent='Ver imagen · '+row.file_name;return}
    const blob=demo?await demoBlob(demoKey(area,row)):(await app.supabase.storage.from(bucket).download(path(area,row))).data;
    if(!live()||!button.isConnected)return;
    if(!blob)return 'No se pudo recuperar el archivo.';
    if(!['image/png','image/jpeg','image/webp'].includes(row.file_type)||blob.type!==row.file_type){download(blob,row.file_name);return}
    const image=new Image();image.alt=row.file_name;image.src=URL.createObjectURL(blob);
    try{await image.decode()}finally{URL.revokeObjectURL(image.src)}
    if(live()&&button.isConnected){button.after(image);button.textContent='Ocultar imagen · '+row.file_name}
  }
  find('[data-refresh-log]').onclick=()=>run(refresh);
  more.onclick=()=>run(()=>refresh(true));
  timeline.onclick=e=>{
    const review=e.target.closest('[data-decision]');
    if(review&&live()&&filing(area)){
      const row=entries.find(r=>r.id===review.dataset.note),key=review.dataset.decision;
      if(!row||row.revoked_at||busy)return;
      const warning=key==='revoke'?'Se bloquearán nuevas descargas. Las copias ya descargadas seguirán existiendo.':'La decisión quedará registrada y no modifica saldos ni pagos.';
      if(!confirm(review.textContent+' · '+row.file_name+'\n'+warning))return;
      run(async()=>{
        await decide(app,row,key);
        if(!live())return;
        await refresh();
        return key==='revoke'?'Descarga revocada.':'Revisión registrada.';
      });
      return;
    }
    const button=e.target.closest('[data-proof]');
    if(button)run(()=>read(button));
    const pdf=e.target.closest('[data-visit-pdf]');
    if(pdf)run(async()=>{
      const row=entries.find(r=>r.id===pdf.dataset.visitPdf);
      const {visitPdf}=await import('./visit-pdf.js?v=20261214z');
      if(live()&&row)await visitPdf(app,target,row);
    });
  };
  if(form){
    mentionPicker(app,form,area,target);
    const fields=form.elements;
    const update=()=>{
      const isReport=fields.kind?.value==='report';
      const details=find('[data-report-fields]');
      if(details)details.hidden=details.disabled=!isReport;
      fields.body.placeholder=isReport?rules.template:'Escribí una actualización. Usá @ para mencionar.';
      find('[data-caption]').textContent=isReport?'Trabajo realizado':'Nota interna';
      find('[type=submit]').textContent=isReport?'Guardar parte':'Guardar nota';
      const file=fields.proof.files[0];
      const options=find('[data-file-options]');
      if(options)options.hidden=options.disabled=!file;
      find('[data-clear-file]').hidden=!file;
      find('[data-filename]').textContent=file?file.name:'Hasta 15 MB · Imágenes hasta 24 MP';
    };
    form.onchange=update;update();
    find('[data-clear-file]').onclick=()=>{fields.proof.value='';update()};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!ready||!live(true))return;
      const body=fields.body.value.trim(),kind=fields.kind?.value||'note';
      if(!body){msg.textContent='Escribí el detalle.';return}
      const file=fields.proof.files[0],mentions=mentionedUsers(app,body,area,target);
      if(mentions.length>30){msg.textContent='El máximo es de 30 integrantes por nota.';return}
      const row={id:crypto.randomUUID(),organization_id:org,[field]:target.id,body,mentions};
      if(!records[area])row.kind=kind;
      if(kind==='report'){
        row.minutes=Number(fields.minutes.value);
        row.supplies=fields.supplies.value.trim()||null;
        row.signed_by=fields.signed_by.value.trim()||null;
        if(row.signed_by?.length===1){msg.textContent='Completá el nombre del receptor.';return}
      }
      run(async()=>{
        if(file){
          if(!await checkFile(file))return 'Elegí PDF, PNG, JPG o WebP válido de hasta 15 MB y 24 MP.';
          if(!live(true))return;
          row.file_name=file.name;row.file_type=file.type;
          if(filing(area)){
            row.file_kind=fields.file_kind.value;
            if(demo)stampDemo(row,work);
          }
          if(demo)await demoBlob(demoKey(area,row),file);
          else{
            const {error}=await app.supabase.storage.from(bucket).upload(path(area,row),file,{contentType:file.type,upsert:false});
            if(error)throw error;
          }
        }
        if(!live(true))return;
        if(demo){
          const rows=app.data.workEntries??=[];
          rows.unshift({...row,created_by:user,created_at:new Date().toISOString()});
          try{app.saveDemo()}catch(error){rows.shift();throw error}
        }else{
          const {error}=await app.supabase.from(table).insert(row).select('id').single();
          if(error)throw error;
        }
        if(!live())return;
        form.reset();update();await refresh();
        return kind==='report'?'Parte guardado.':'Nota guardada.';
      });
    };
  }
  run(refresh);
}

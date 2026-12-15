import {records} from './record-rules.js';
import {openRecord} from './record-dialog.js?v=20261214zc';

// Retrieve only pending metadata when the authorized user opens the panel.
export function reviewQueue(app,host,staff,people=[]){
  host.replaceChildren();
  const org=app.activeOrganization.id,user=app.currentUser.id;
  const areas=staff?['staff']:['payment','invoice','expense','contract'];
  const allowed=()=>app.currentMembership?.active&&app.currentProfile?.active&&
    app.activeOrganization?.id===org&&app.currentUser?.id===user&&
    (staff?app.hasPermission('employees.records')&&app.hasPermission('employees.view'):app.hasPermission('billing.view'));
  if(!allowed())return;
  host.innerHTML=`<details class="record-queue"><summary>Documentos pendientes de revisión</summary>
    <div></div><footer><button class="mini-btn" type="button">Anterior</button>
    <button class="mini-btn" type="button">Actualizar</button>
    <button class="mini-btn" type="button">Siguiente</button></footer></details>`;
  const box=host.firstElementChild,list=box.querySelector('div');
  const [prev,refresh,next]=box.querySelectorAll('button'),size=12;
  const valid=()=>allowed()&&box.isConnected&&box.open;
  let page=0,sequence=0;
  const {esc,fmtDateTime}=app.format;
  async function draw(){
    const stamp=++sequence;
    list.textContent='';prev.disabled=next.disabled=true;
    if(!valid())return;
    const start=page*size;
    list.textContent='Buscando documentos…';
    try{
      let rows;
      if(app.mode==='demo'){
        rows=(app.data.workEntries||[]).filter(r=>r.organization_id===org&&r.review_state==='pending'&&!r.revoked_at)
          .map(r=>({...r,area:areas.find(a=>r[records[a].field])})).filter(r=>r.area).slice(start,start+size+1);
      }else{
        const {data,error}=await app.supabase.from('record_notes')
          .select('area,record_id,file_name,created_at,created_by').eq('organization_id',org)
          .in('area',areas).eq('review_state','pending').is('revoked_at',null)
          .order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+size);
        if(error)throw error;
        rows=data;
      }
      if(!valid()||stamp!==sequence)return;
      prev.disabled=!page;next.disabled=rows.length<=size;
      list.innerHTML=rows.slice(0,size).map((row,i)=>`<button type="button" data-entry="${i}">
        <span>${records[row.area].label} · ${esc(row.file_name)}</span>
        <small>${esc(fmtDateTime(row.created_at))}${row.created_by===user?' · Requiere otra persona':''}</small>
      </button>`).join('')||'No hay archivos pendientes en esta página.';
      list.onclick=async e=>{
        const button=e.target.closest('[data-entry]');
        if(!valid()||!button)return;
        const row=rows[Number(button.dataset.entry)],rule=records[row.area];
        const id=row.record_id||row[rule.field];
        const {data:target}=app.mode==='demo'?{data:(staff?people:app.data[{
          payment:'payments',expense:'expenses',invoice:'invoices',contract:'contracts'
        }[row.area]]||[]).find(r=>r.id===id&&r.organization_id===org)}:
          await app.supabase.from(rule.table).select('*').eq('organization_id',org).eq('id',id).maybeSingle();
        if(!valid()||stamp!==sequence)return;
        if(!target)return app.notify('Revisá el acceso y actualizá la lista.');
        const dialog=openRecord(app,button,row.area,target,target.full_name||target.supplier||target.service||target.internal_number||row.file_name);
        dialog?.addEventListener('close',()=>{if(valid())draw()},{once:true});
      };
    }catch{
      if(valid()&&stamp===sequence)list.textContent='No se pudo leer la lista. Actualizá para reintentar.';
    }
  }
  box.ontoggle=()=>{page=0;draw()};
  prev.onclick=()=>{page--;draw()};refresh.onclick=()=>{page=0;draw()};next.onclick=()=>{page++;draw()};
}

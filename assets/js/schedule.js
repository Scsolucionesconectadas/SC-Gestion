const esc=v=>window.SC_APP.format.esc(v);
const key=s=>String(s||'').toLowerCase().trim().replace(/\s+/g,' ');
const names=list=>String(list||'').split(',').map(v=>v.trim()).filter(Boolean);
const asTime=s=>Date.parse(s+'Z');
const localDay=(app)=>new Intl.DateTimeFormat('sv-SE',{timeZone:app.activeOrganization.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
const offset=(s,n)=>new Date(asTime(s+'T00:00')+n*86400000).toISOString().slice(0,10);

export function conflict(jobs,row,config){
  const begin=asTime(row.starts_at),day=new Date(begin),end=begin+row.minutes*60000;
  const midnight=asTime(row.starts_at.slice(0,10)+'T00:00');
  if(!Number.isFinite(begin)||!Number.isInteger(row.minutes)||row.minutes<5||row.minutes>720)return '23514';
  for(const [name,field] of [['professional','agenda_people'],['resource','agenda_rooms']]){
    if(row.blocked&&!row[name])continue;
    const list=names(config[field]);
    if(list.length&&!list.some(v=>key(v)===key(row[name])))return 'unknown_schedule';
  }
  if(!row.blocked&&((day.getUTCDay()||7)>Number(config.agenda_days||7)||
    begin<midnight+(config.agenda_open||0)*3600000||end>midnight+(config.agenda_close||24)*3600000))return 'outside_schedule';
  if(jobs.some(j=>j.id!==row.id&&j.organization_id===row.organization_id&&j.kind==='agenda'&&j.status!=='cancelled'&&
    ((row.resource&&key(row.resource)===key(j.resource))||(row.professional&&key(row.professional)===key(j.professional)))&&
    begin<asTime(j.starts_at)+j.minutes*60000&&end>asTime(j.starts_at)))return '23P01';
}
const options=list=>list.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
export function assignment(app,jobs,label){
  const field=(name,title,config,required)=>{
    const list=names(config);
    const known=[...new Set(jobs.map(j=>j[name]).filter(Boolean))].sort();
    const input=list.length?`<select name="${name}" required><option value="">Elegí una opción</option>${options(list)}</select>`:
      `<input list="known-${name}" name="${name}" maxlength="64" ${required?'required':''} placeholder="${required?'Nombre del recurso':'Sin asignar'}">
      <datalist id="known-${name}">${options(known)}</datalist>`;
    return `<label>${esc(title)}${input}</label>`;
  };
  return field('professional','Profesional',app.data.industry.agenda_people,false)+
    field('resource',label,app.data.industry.agenda_rooms,true);
}

export function blockEditor(app){
  return `<details class="schedule-block"><summary>Bloquear disponibilidad</summary>
    <form data-form="block"><label>Motivo<select name="target"><option value="professional">Ausencia de profesional</option>
    <option value="resource">Recurso fuera de servicio</option></select></label>
    <label>Profesional o recurso<input name="block_name" required maxlength="64" list="block-names"></label>
    <datalist id="block-names"></datalist>
    <label>Desde<input type="datetime-local" name="block_start" required></label>
    <label>Duración en minutos<input type="number" name="block_minutes" required min="5" max="720" value="${app.data.industry.agenda_minutes||30}"></label>
    <button class="btn btn-secondary" type="submit">Guardar bloqueo</button></form></details>`;
}

export function mountSchedule(app,body,jobs,initial){
  const $=s=>body.querySelector(s),date=$('[data-job-date]'),form=$('[data-form=job]'),block=$('[data-form=block]');
  const today=localDay(app);
  if(block){
    const f=block.elements;
    const suggest=()=>{
      const k=f.target.value;
      const list=names(app.data.industry[k==='professional'?'agenda_people':'agenda_rooms']);
      $('#block-names').innerHTML=options(list.length?list:[...new Set(jobs.map(j=>j[k]).filter(Boolean))]);
    };
    suggest();
    f.target.onchange=()=>{f.block_name.value='';suggest()};
  }
  if(form){
    const f=form.elements;
    const slots=$('[data-slots]');
    const refresh=()=>{
      const day=f.starts_at.value.slice(0,10)||date?.value||today;
      const cfg=app.data.industry,minutes=Number(f.minutes.value);
      slots.replaceChildren();
      if(!f.resource.value.trim()||!f.minutes.checkValidity()||!f.professional.checkValidity())return;
      const buttons=[];
      const org=app.activeOrganization;
      const now=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
      const requested=f.starts_at.value?new Date(asTime(f.starts_at.value)):null;
      const start=requested?requested.getUTCHours()*60+requested.getUTCMinutes():0;
      for(let m=Math.max((cfg.agenda_open??0)*60,start);m+minutes<=(cfg.agenda_close||24)*60&&buttons.length<6;m+=15){
        const time=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
        if(day===today&&time<now)continue;
        const candidate={id:form.dataset.edit,organization_id:org.id,starts_at:day+'T'+time,minutes,
          resource:f.resource.value,professional:f.professional.value};
        if(!conflict(jobs,candidate,cfg))buttons.push(`<button type="button" data-slot="${candidate.starts_at}">${time}</button>`);
      }
      slots.innerHTML=`<small>${buttons.length?'Próximos horarios':'Sin más horarios desde la hora elegida'} · ${day.split('-').reverse().join('/')}</small>${buttons.join('')}`;
    };
    form.addEventListener('input',refresh);
    slots.onclick=e=>{if(e.target.dataset.slot)f.starts_at.value=e.target.dataset.slot};
    const reset=()=>{
      form.reset();delete form.dataset.edit;f.title.disabled=f.client_id.disabled=false;
      form.querySelector('h3').textContent='Nuevo turno';
      form.querySelector('[type=submit]').textContent='Reservar turno';
      $('[data-stop-edit]').hidden=true;refresh();
    };
    $('[data-stop-edit]').onclick=reset;
    body.addEventListener('click',e=>{
      const id=e.target.closest('[data-reschedule]')?.dataset.reschedule;
      const job=id&&jobs.find(row=>row.id===id);
      if(!job)return;
      form.dataset.edit=id;
      form.querySelector('h3').textContent='Reprogramar turno';
      for(const k of ['client_id','title','resource','professional','minutes'])f[k].value=job[k]??'';
      f.starts_at.value=job.starts_at.slice(0,16);
      f.title.disabled=f.client_id.disabled=true;
      form.querySelector('[type=submit]').textContent='Guardar nuevo horario';
      $('[data-stop-edit]').hidden=false;
      f.starts_at.focus();refresh();
    });
    date?.addEventListener('input',refresh);
  }
  if(!date)return;
  const strip=$('[data-calendar]');
  const pick=$('[data-professional]');
  pick.innerHTML='<option value="">Todo el equipo</option>'+options([...new Set(jobs.map(j=>j.professional).filter(Boolean))].sort());
  pick.value=initial?.professional||'';
  if(pick.selectedIndex<0)pick.value='';
  let base=initial?.week||date.value||today;
  const draw=()=>{
    const monday=offset(base,1-(new Date(asTime(base+'T00:00')).getUTCDay()||7));
    strip.dataset.week=monday;
    const days=Array.from({length:7},(_,i)=>{
      const day=offset(monday,i);
      const count=jobs.filter(j=>j.starts_at.startsWith(day)&&j.status!=='cancelled'&&!j.blocked&&
        (!pick.value||j.professional===pick.value)).length;
      return `<button type="button" data-day="${day}" aria-label="${day}, ${count} turnos" aria-pressed="${date.value===day}" class="${day===today?'today':''}">
        ${['Lu','Ma','Mi','Ju','Vi','Sá','Do'][i]}<b>${day.slice(-2)}</b><small>${count||'–'}</small></button>`;
    }).join('');
    strip.innerHTML=`<div><button type="button" data-week="-7" aria-label="Semana anterior">‹</button>
      <strong>${monday.split('-').reverse().join('/')} – ${offset(monday,6).split('-').reverse().join('/')}</strong>
      <button type="button" data-day="${today}">Hoy</button><button type="button" data-week="7" aria-label="Semana siguiente">›</button></div>
      <div class="calendar-days">${days}</div>`;
  };
  strip.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.dataset.week){base=offset(base,Number(btn.dataset.week));draw();return}
    date.value=date.value===btn.dataset.day?'':btn.dataset.day;
    date.dispatchEvent(new Event('input'));
  };
  date.addEventListener('input',()=>{base=date.value||base;draw()});
  pick.onchange=()=>date.dispatchEvent(new Event('input'));
  draw();date.oninput();
}

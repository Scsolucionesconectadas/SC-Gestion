import {retention} from './document-review.js';
export const deliveryLabels={
  optional:'Parte opcional',report:'Parte obligatorio',evidence:'Parte con archivo',
  acceptance:'Parte, archivo y conformidad'
};
export const channels={other:'Otro',phone:'Teléfono',chat:'Mensajería',email:'Correo',web:'Web',onsite:'Presencial'};
const num=(v,min,max,initial)=>Number.isInteger(v)&&v>=min&&v<=max?v:initial;
export function serviceRules(org){
  const s=org?.settings?.work||{};
  const categories=Array.isArray(s.categories)?s.categories.filter(x=>typeof x==='string'&&x.trim()).slice(0,10):[];
  return {
    refunds:Array.isArray(s.refunds)?s.refunds.filter(r=>typeof r==='string'&&r.trim().length>=3).slice(0,8):['Producto dañado','Error de entrega','Cambio solicitado'],
    delivery:Object.hasOwn(deliveryLabels,s.delivery)?s.delivery:'optional',
    categories:categories.length?categories:['Consulta','Incidente','Solicitud'],
    template:typeof s.template==='string'?s.template.slice(0,500):'Indicá el problema, qué hiciste y qué quedó pendiente.',
    hours:num(s.hours,1,168,8),capacity:num(s.capacity,1,120,40)
  };
}
export function reportReady(rule,entries){
  return rule==='optional'||entries.some(e=>e.kind==='report'&&
    (rule==='report'||(e.file_name&&(rule==='evidence'||e.signed_by))));
}

// Work in wall-clock minutes of the company, independently of the visitor's browser time zone.
export function firstResponse(app,ticket,now=new Date()){
  const zone=app.activeOrganization.timezone||'America/Argentina/Buenos_Aires';
  const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
  const wall=t=>{
    const p=Object.fromEntries(fmt.formatToParts(new Date(t)).map(x=>[x.type,x.value]));
    return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)/60000;
  };
  if(!Number.isFinite(Date.parse(ticket.created_at)))return 'Sin fecha de apertura';
  const cfg=app.data.industry||{},start=wall(ticket.created_at),end=wall(ticket.first_response_at||now);
  const open=Number(cfg.agenda_open??0)*60,close=Number(cfg.agenda_close??24)*60;
  const days=Number(cfg.agenda_days||7);
  const target=serviceRules(app.activeOrganization).hours*60;
  let work=0;
  for(let d=Math.floor(start/1440)*1440;d<end;d+=1440){
    if((new Date(d*60000).getUTCDay()||7)<=days)work+=Math.max(0,Math.min(end,d+close)-Math.max(start,d+open));
  }
  const duration=m=>Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';
  if(ticket.first_response_at)return 'Respuesta en '+duration(work)+(work<=target?' · En plazo':' · Tardía');
  return work>=target?'Plazo excedido · '+duration(work-target):'Quedan '+duration(target-work);
}

export function mountServiceRules(app,root,active){
  const org=app.activeOrganization,user=app.currentUser.id,{esc}=app.format;
  const prefs=serviceRules(org),cfg=app.data.industry||{};
  const availability=key=>active[key]?'':'<p><strong>Módulo inactivo.</strong> Podés guardar sus reglas anticipadamente. Se activa desde Rubros y módulos.</p>';
  root.innerHTML=`<form class="work-settings" id="serviceRules">
    <section class="panel"><header><span>01</span><h3>Mesa de ayuda</h3></header>
      ${availability('support')}
      <label>Categorías de ticket<textarea rows="4" name="categories" required maxlength="509">${esc(prefs.categories.join('\n'))}</textarea></label>
      <p>Una por línea. Hasta 10 categorías de 50 caracteres. Cambiarlas conserva el historial.</p>
      <label>Primera respuesta en horas de atención<input name="hours" type="number" required min="1" max="168" value="${prefs.hours}"></label>
      <p>${['','Lunes','Lunes a martes','Lunes a miércoles','Lunes a jueves','Lunes a viernes','Lunes a sábado','Todos los días'][cfg.agenda_days||7]} de ${cfg.agenda_open??0} a ${cfg.agenda_close??24} h según Agenda. El objetivo se recalcula con la configuración actual. La fecha objetivo del ticket es independiente.</p>
    </section>
    <section class="panel"><header><span>02</span><h3>Órdenes de trabajo</h3></header>
      ${availability('orders')}
      <fieldset><legend>Requisito para entregar</legend>${Object.entries(deliveryLabels).map(([k,v])=>`<label><input type="radio" name="delivery" value="${k}" ${k===prefs.delivery?'checked':''}>${v}</label>`).join('')}</fieldset>
      <p>Rige para todas las órdenes abiertas. Si exigís archivo y conformidad, ambos deben estar en el mismo parte. La aprobación previa del cliente sigue siendo independiente.</p>
      <label>Guía para completar el parte<textarea name="template" required rows="3" maxlength="500">${esc(prefs.template)}</textarea></label>
      <p>El equipo verá esta indicación al escribir el trabajo realizado.</p>
    </section>
    <section class="panel"><header><span>03</span><h3>Proyectos</h3></header>
      ${availability('projects')}
      <label>Referencia semanal por persona en horas<input name="capacity" type="number" min="1" max="120" required value="${prefs.capacity}"></label>
      <p>Compará las estimaciones de tareas con vencimiento en los próximos siete días. Es una referencia de carga, sin descontar licencias.</p>
    </section>
    <section class="panel"><header><span>04</span><h3>Punto de venta</h3></header>
      <label>Motivos frecuentes de devolución<textarea name="refunds" rows="4" maxlength="487">${esc(prefs.refunds.join('\n'))}</textarea></label>
      <p>Hasta ocho motivos de 3 a 60 caracteres, uno por línea. Cada cajero puede completar el detalle antes de confirmar. Dejalo vacío para escribir siempre el motivo.</p>
    </section>
    <section class="panel"><header><span>05</span><h3>Archivos de administración y legajos</h3></header>
      <label>Conservación sugerida<select name="keepMonths">${[0,6,12,24,36,60,120].map(m=>`<option value="${m}" ${retention(org.settings?.work)===m?'selected':''}>${m?m+' meses':'Sin plazo definido'}</option>`).join('')}</select></label>
      <p>El plazo se guarda con cada archivo nuevo. No borra el documento al vencer.</p>
      <label class="surface-toggle"><b>Solicitar revisión a otra persona</b>
        <span class="word-switch"><input name="reviewFiles" type="checkbox" ${org.settings?.work?.reviewFiles===true?'checked':''}><span aria-hidden="true"></span></span>
      </label>
      <p>Los propietarios pueden revisar los legajos. Para administración también se admite el permiso de aprobación. Si sos la única persona autorizada, tu archivo quedará pendiente.</p>
    </section>
    <footer><span role="status"></span><button type="submit" class="btn btn-primary">Guardar reglas</button></footer>
  </form>`;
  const form=root.querySelector('form'),msg=form.querySelector('[role=status]');
  const current=()=>form.isConnected&&app.activeOrganization?.id===org.id&&user===app.currentUser?.id&&app.currentMembership?.role==='owner';
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!current()||form.inert)return;
    const values=Object.fromEntries(new FormData(form));
    const categories=values.categories.split('\n').map(v=>v.trim()).filter(Boolean);
    if(!categories.length||categories.length>10||categories.some(x=>x.length>50)||
      new Set(categories.map(s=>s.toLocaleLowerCase('es'))).size!==categories.length){
      msg.textContent='Revisá la cantidad, el largo y los nombres repetidos de las categorías.';return;
    }
    if(!values.template.trim()){msg.textContent='Completá la guía del parte.';return}
    const refunds=values.refunds.split('\n').map(r=>r.trim()).filter(Boolean);
    if(refunds.length>8||refunds.some(r=>r.length<3||r.length>60)||new Set(refunds.map(r=>r.toLowerCase())).size!==refunds.length){
      msg.textContent='Revisá los motivos de devolución y quitá los repetidos.';return;
    }
    const work={...org.settings?.work,keepMonths:Number(values.keepMonths),reviewFiles:values.reviewFiles==='on',refunds,categories,hours:Number(values.hours),capacity:Number(values.capacity),delivery:values.delivery,template:values.template.trim()};
    const settings={...org.settings,work};
    form.inert=true;
    try{
      if(app.mode!=='demo'){
        const {error}=await app.supabase.from('organizations').update({settings}).eq('id',org.id).select('id').single();
        if(error)throw error;
      }
      if(!current())return;
      org.settings=settings;
      if(app.mode==='demo'){app.data.organizationSettings=settings;app.saveDemo()}
      app.notify('Reglas de servicio guardadas para '+org.name);
    }catch{if(current())msg.textContent='No pudimos guardar las reglas. Revisá tu conexión y permisos.'}
    finally{form.inert=false}
  };
}

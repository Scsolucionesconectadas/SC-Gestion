import {sendAccess} from './access-delivery.js?v=20261214u';

const sections={projects:'Proyectos',quotes:'Presupuestos vinculados',billing:'Comprobantes internos',support:'Tickets de soporte',orders:'Ver y decidir órdenes de trabajo'};

export function mountPortalAccess(app,client,aside){
  if(!aside||app.mode!=='supabase'||app.currentMembership?.role!=='owner'||client.status!=='active'||client.merged_into_id)return;
  const team=app.activeOrganization.id,actor=app.currentUser.id,customer=client.id;
  const industry=app.data.industry||{},esc=app.format.esc;
  const enabled=key=>!industry.paused_modules?.includes(key)&&!industry.excluded_modules?.includes(key)&&
    (key!=='orders'||industry.modules?.includes(key)&&industry.included?.includes(key));
  const host=document.createElement('section');
  host.className='portal-access';
  host.innerHTML=`<details><summary>Portal del cliente</summary>
    <p>Compartí solo lo que necesita este cliente. Órdenes le permite aprobar o rechazar trabajos. Las demás secciones son de lectura.</p>
    <p role="status" data-state></p>
    <form hidden>
      <fieldset><legend>Información visible</legend>
      ${Object.entries(sections).map(([key,label])=>`<label><input type="checkbox" name="feature" value="${key}" ${enabled(key)?'':'disabled'}> ${label}${enabled(key)?'':' · Módulo inactivo'}</label>`).join('')}
      </fieldset>
      <label>Vigencia desde hoy<select name="days"><option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option></select></label>
      <button type="submit" class="btn btn-primary" name="grant">Habilitar cuenta existente</button>
      <button type="submit" class="btn btn-secondary" name="invite">Invitar cliente nuevo por correo</button>
      <button type="button" class="btn btn-secondary" data-resend hidden>Reenviar invitación</button>
      <button type="button" class="btn btn-secondary" data-revoke hidden>Revocar acceso</button>
    </form>
    <details class="access-history"><summary>Historial de accesos</summary><div data-history></div></details>
    <a href="./portal.html" target="_blank" rel="noopener noreferrer">Abrir portal del cliente ↗</a>
  </details>`;
  aside.prepend(host);
  const find=s=>host.querySelector(s), state=find('[data-state]'), form=find('form'),details=find('details');
  const revoke=find('[data-revoke]'),save=find('[type=submit]'),email=client.email?.trim();
  const resend=find('[data-resend]'),invite=find('[name=invite]'),history=find('[data-history]');
  const date=value=>new Date(value).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'});
  const live=()=>host.isConnected&&app.currentUser?.id===actor&&team===app.activeOrganization?.id&&app.currentMembership?.role==='owner';
  let grant=null,busy=false;
  async function audit(){
    history.textContent='Consultando historial…';
    try{
      const {data,error}=await app.supabase.rpc('manage_client_portal',{team,customer,operation:'history'});
      if(!live())return;
      if(error||!Array.isArray(data))throw Error();
      history.innerHTML=data.map(item=>{
        const end=item.revoked_at?'Revocado el '+date(item.revoked_at)+' · '+(item.revoked_by||'Sistema'):
          item.invited_until&&!item.accepted_at?'Invitación hasta el '+date(item.invited_until):'Acceso hasta el '+date(item.expires_at);
        return `<article><b>${esc(date(item.granted_at))} · ${esc(item.author||'Propietario')}</b>
          <span>${esc(item.sections.map(k=>sections[k]).join(' · '))}</span>
          ${item.accepted_at?`<span>Activado el ${esc(date(item.accepted_at))}</span>`:''}<span>${esc(end)}</span></article>`;
      }).join('')||'Sin accesos anteriores.';
    }catch{if(live())history.textContent='No pudimos consultar el historial.'}
  }
  async function deliver(){
    state.textContent='Enviando invitación…';
    const result=await sendAccess(app,{org:team,scope:'portal',access:grant.id,customer});
    if(live())state.textContent=result.message+' Activación pendiente hasta el '+date(grant.invited_until)+'.';
  }
  async function request(operation,extra={}){
    if(!live()||busy)return;
    busy=true;
    form.inert=true;
    state.textContent=operation==='status'?'Consultando acceso…':'Guardando…';
    try{
      const {data,error}=await app.supabase.rpc('manage_client_portal',{team,customer,operation,expected:grant?.id||null,...extra});
      if(!live())return;
      if(error)throw error;
      grant=data;
      form.hidden=false;
      revoke.hidden=!grant;
      for(const input of form.querySelectorAll('[name=feature]'))input.checked=!input.disabled&&Boolean(grant?.sections.includes(input.value));
      save.textContent=grant?.active?'Actualizar y renovar':'Habilitar cuenta existente';
      invite.hidden=Boolean(grant);
      resend.hidden=!grant?.pending||Date.parse(grant.invited_until)<=Date.now();
      state.textContent=email+' · '+(grant?.pending?(resend.hidden?'Invitación vencida. Revocala para crear otra.':'Activación pendiente hasta el '+date(grant.invited_until)):
        grant?.active?'Habilitado hasta el '+date(grant.expires_at):
        grant?'Inactivo':operation==='revoke'?'Acceso revocado':'Sin acceso');
      if(operation==='invite')await deliver();
      if(live()&&find('.access-history').open)await audit();
    }catch(error){
      form.hidden=operation==='status'||error.code==='40001';
      state.textContent=error.message==='recipient_unavailable'?(operation==='grant'?'Si el cliente aún no tiene cuenta, usá Invitar cliente nuevo. Solo se admiten cuentas externas confirmadas.':'Revisá el correo. Si ya tiene cuenta externa, usá Habilitar cuenta existente.'):
        error.message==='section_unavailable'?'Revisá los módulos activos de esta empresa.':
        error.message==='invite_limit'?'Se alcanzó el límite de invitaciones por hora. Intentá más tarde.':
        'No se pudo confirmar el acceso. Cerrá esta sección y volvé a abrirla para consultar el estado.';
    }finally{form.inert=false;busy=false}
  }
  details.ontoggle=()=>{
    if(!details.open)return;
    if(!email){state.textContent='Cargá el correo del cliente en la ficha para habilitar su acceso.';return}
    request('status');
  };
  form.onsubmit=event=>{
    event.preventDefault();
    const features=new FormData(form).getAll('feature'),days=Number(form.elements.days.value);
    if(!features.length){state.textContent='Elegí al menos una sección.';return}
    const isNew=event.submitter===invite;
    const action=isNew?'Enviar una invitación por correo y compartir':'Compartir';
    if(confirm(`¿${action} los registros de ${client.business_name} con ${email} durante ${days} días?\n${features.map(f=>sections[f]).join(' · ')}`))
      request(isNew?'invite':'grant',{recipient:email,features,days});
  };
  find('.access-history').ontoggle=event=>{if(live()&&event.target.open)void audit()};
  resend.onclick=async()=>{
    if(busy||!live()||!grant?.pending||!confirm('¿Enviar un nuevo enlace a '+email+' e invalidar el anterior? Se mantienen las secciones y vigencia originales.'))return;
    busy=form.inert=true;
    try{await deliver()}finally{busy=form.inert=false}
  };
  revoke.onclick=()=>{if(grant&&confirm('¿Revocar el acceso de '+email+' al portal de este cliente?'))request('revoke')};
}

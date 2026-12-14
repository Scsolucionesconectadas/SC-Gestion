const sections={projects:'Proyectos',quotes:'Presupuestos vinculados',billing:'Comprobantes internos',support:'Tickets de soporte',orders:'Ver y decidir órdenes de trabajo'};

export function mountPortalAccess(app,client,aside){
  if(!aside||app.mode!=='supabase'||app.currentMembership?.role!=='owner'||client.status!=='active'||client.merged_into_id)return;
  const team=app.activeOrganization.id,actor=app.currentUser.id,customer=client.id;
  const host=document.createElement('section');
  host.className='portal-access';
  host.innerHTML=`<details><summary>Portal del cliente</summary>
    <p>Cuenta externa con correo confirmado. Solo Órdenes permite aprobar o rechazar trabajos. El acceso se habilita sin enviar correos.</p>
    <p role="status" data-state></p>
    <form hidden>
      <fieldset><legend>Información visible</legend>
      ${Object.entries(sections).map(([key,label])=>`<label><input type="checkbox" name="feature" value="${key}"> ${label}</label>`).join('')}
      </fieldset>
      <label>Vigencia desde hoy<select name="days"><option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option></select></label>
      <button type="submit" class="btn btn-primary">Habilitar acceso</button>
      <button type="button" class="btn btn-secondary" data-revoke hidden>Revocar acceso</button>
    </form>
    <a href="./portal.html" target="_blank" rel="noopener noreferrer">Abrir portal del cliente ↗</a>
  </details>`;
  aside.prepend(host);
  const find=s=>host.querySelector(s), state=find('[data-state]'), form=find('form'),details=find('details');
  const revoke=find('[data-revoke]'),save=find('[type=submit]'),email=client.email?.trim();
  const live=()=>host.isConnected&&app.currentUser?.id===actor&&team===app.activeOrganization?.id&&app.currentMembership?.role==='owner';
  let grant=null,busy=false;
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
      for(const input of form.querySelectorAll('[name=feature]'))input.checked=grant?.sections.includes(input.value)||false;
      save.textContent=grant?'Actualizar y renovar':'Habilitar acceso';
      state.textContent=email+' · '+(grant?.active?'Habilitado hasta el '+new Date(grant.expires_at).toLocaleDateString('es-AR'):
        grant?'Inactivo':operation==='revoke'?'Acceso revocado':'Sin acceso');
    }catch(error){
      form.hidden=true;
      state.textContent=error.message==='recipient_unavailable'?'Falta una cuenta externa habilitada con el correo confirmado de la ficha. Consultá al administrador.':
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
    if(confirm(`¿Compartir los registros de ${client.business_name} con ${email} durante ${days} días?\n${features.map(f=>sections[f]).join(' · ')}`))
      request('grant',{recipient:email,features,days});
  };
  revoke.onclick=()=>{if(grant&&confirm('¿Revocar el acceso de '+email+' al portal de este cliente?'))request('revoke')};
}

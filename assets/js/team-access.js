import {pendingRoles,validPendingLogin} from './people.js?v=20261214u';
import {sendAccess} from './access-delivery.js?v=20261214u';

const $=id=>document.getElementById(id);
const messages={
  login_taken:'Ya existe una cuenta con ese usuario. Elegí Vincular usuario y comprobá su identidad.',
  use_pending:'Ya existe una ficha con ese usuario. Elegila en el selector de empleados.',
  already_invited:'Hay un enlace vigente. Revocalo desde Altas pendientes antes de crear otro.',
  employee_changed:'La ficha cambió. Actualizá las altas y revisá el nombre, el usuario y el rol.',
  sc_seat_limit:'No quedan lugares en el plan. Revisá las invitaciones pendientes o pedí más cupos a SC.',
  owner_required:'Solo los propietarios de esta empresa pueden preparar cuentas nuevas.',
  employee_permission:'Necesitás permiso de lectura y edición de Empleados para usar esta ficha.',
  invite_limit:'Se alcanzó el límite de invitaciones. Volvé a intentarlo en una hora.',
  'User not found':'Ese usuario no está registrado o está inactivo. Para una persona nueva, usá Crear cuenta.',
  'Permission denied':'Necesitás el permiso Administrar equipo en esta empresa.'
};
export function setupTeamAccess(app){
  const host=$('teamPending'),dialog=$('teamAccess'),add=$('addMemberBtn'),esc=app.format.esc;
  let employees=[],invites=[],sequence=0,busy=false,context='';
  const scope=()=>app.activeView==='team'&&!$('appShell').hidden&&app.currentProfile?.active&&
    app.currentMembership?.active&&app.hasPermission('team.manage')?
    [app.mode,app.activeOrganization.id,app.currentUser.id,app.currentMembership.role,
      app.hasPermission('employees.write'),app.hasPermission('employees.view')].join('/'):'';
  const owner=()=>app.currentMembership?.role==='owner';
  const action=(op,details={})=>app.supabase.rpc('team_invitation',{org:app.activeOrganization.id,op,details});
  const close=()=>{dialog.close();dialog.replaceChildren()};
  const clear=()=>{
    sequence++;context='';employees=[];invites=[];host.hidden=true;host.replaceChildren();close();
  };
  const field=(name,label,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" required ${extra}></label>`;
  function draw(history=[]){
    const planned=employees.filter(e=>!invites.some(i=>i.employee===e.id));
    const rows=[...planned,...invites];
    host.hidden=!rows.length&&!history.length;
    host.innerHTML=rows.length?`<header><h3>Altas pendientes · ${rows.length}</h3><button type="button" data-refresh>Actualizar</button></header>
      ${rows.map(row=>{
        const issued=Boolean(row.expires),expired=issued&&Date.parse(row.expires)<=Date.now();
        const detail=issued?(expired?'Enlace vencido':'Vence '+app.format.fmtDateTime(row.expires)):'Falta el correo de invitación';
        return `<article><div><strong>${esc(row.name)}</strong><span>@${esc(row.username)} · ${esc(pendingRoles[row.role])}</span></div>
          <span class="invite-state">${esc(detail)}</span>
          <button type="button" class="btn btn-secondary" ${issued?'data-revoke':'data-prepare'}="${esc(row.id)}">${issued?(expired?'Descartar':'Revocar enlace'):'Completar alta'}</button></article>`;
      }).join('')}`:'';
    if(history.length)host.insertAdjacentHTML('beforeend',`<details class="access-history"><summary>Historial de invitaciones · ${history.length} recientes</summary>
      ${history.map(row=>{
        const [label,date]=row.accepted?['Activada',row.accepted]:row.revoked?['Revocada',row.revoked]:
          Date.parse(row.expires)<=Date.now()?['Vencida',row.expires]:['Vence',row.expires];
        return `<article><div><strong>@${esc(row.username)} · ${esc(pendingRoles[row.role])}</strong>
          <span>Creada el ${esc(app.format.fmtDateTime(row.created))}</span></div>
          <span>${label} · ${esc(app.format.fmtDateTime(date))}</span></article>`;
      }).join('')}</details>`);
  }
  async function refresh(){
    const next=scope();
    if(next!==context)clear();
    if(!next)return;
    context=next;
    add.textContent=owner()?'Agregar usuario':'Vincular usuario';
    if(!owner())return;
    const ticket=++sequence;
    try{
      const demo=app.mode==='demo';
      const {data,error}=demo?{data:{employees:(app.data.employees||[]).filter(e=>e.active&&e.pending_username&&
        e.organization_id===app.activeOrganization.id&&app.hasPermission('employees.view')&&app.hasPermission('employees.write'))
        .map(e=>({id:e.id,name:e.full_name,role:e.pending_role,username:e.pending_username})),invites:[]}}:await action('list');
      if(ticket!==sequence||next!==scope())return;
      if(error)throw error;
      employees=data?.employees||[];invites=data?.invites||[];
      draw(data?.history);
    }catch{
      if(ticket!==sequence||next!==scope())return;
      employees=[];invites=[];host.hidden=false;
      host.innerHTML='<p role="alert">No se pudieron consultar las altas. <button type="button" data-refresh>Reintentar</button></p>';
    }
  }

  function open(mode='create',employeeId='',login=''){
    if(!scope()||busy)return;
    const creating=owner()&&mode==='create';
    const roles=creating?pendingRoles:{...pendingRoles,admin:'Administrador',...(owner()?{owner:'Propietario'}:{})};
    const available=employees.filter(e=>!invites.some(i=>i.employee===e.id));
    const org=app.activeOrganization.id,initial=scope();
    dialog.innerHTML=`<header><div><small>${esc(app.activeOrganization.name)} · Equipo</small><h2 id="accessTitle">Agregar usuario</h2></div>
      <button type="button" data-dismiss aria-label="Cerrar">×</button></header>
      ${owner()?`<div class="access-tabs" role="group" aria-label="Tipo de alta">
        <button type="button" data-mode="create" aria-pressed="${creating}">Crear cuenta</button>
        <button type="button" data-mode="link" aria-pressed="${!creating}">Vincular usuario</button></div>`:''}
      <form>
        <p>${creating?'Prepará un enlace de un solo uso. La persona elegirá su contraseña al activar la cuenta.':'Sumá a alguien que ya tiene un usuario en SC Gestión. Conserva su contraseña.'}</p>
        ${creating?`<label>Ficha de empleado<select name="employee"><option value="">Sin ficha pendiente</option>
          ${available.map(e=>`<option value="${esc(e.id)}">${esc(e.name)} · @${esc(e.username)}</option>`).join('')}</select></label>
          ${field('person','Nombre y apellido','text','maxlength="120" minlength="2" autocomplete="off"')}`:''}
        <div class="access-pair">
          ${field('username','Usuario','text','minlength="3" maxlength="32" autocomplete="off" autocapitalize="none"')}
          <label>Rol en la empresa<select name="role">${Object.entries(roles).map(([role,label])=>`<option value="${role}">${esc(label)}</option>`).join('')}</select></label>
        </div>
        ${creating?`${field('email','Correo de invitación','email','maxlength="254" autocomplete="off"')}
          <small>Compartí el enlace solo con la persona indicada. Deberá ingresar este mismo correo. No se envía ningún mensaje desde aquí.</small>`:
          '<label class="access-check"><input type="checkbox" name="active" checked> Habilitar el acceso a esta empresa</label>'}
        <div role="alert"></div><footer><button type="button" class="btn btn-secondary" data-dismiss>Cancelar</button>
        <button type="submit" class="btn btn-primary">${creating?'Generar enlace':'Vincular a la empresa'}</button></footer>
      </form>`;
    const form=dialog.querySelector('form'),f=form.elements,alert=form.querySelector('[role=alert]');
    f.username.value=login;
    if(creating){
      f.employee.onchange=()=>{
        const person=available.find(e=>e.id===f.employee.value);
        f.person.value=person?.name||'';f.username.value=person?.username||'';f.role.value=person?.role||'commercial';
        f.person.readOnly=f.username.readOnly=f.role.disabled=Boolean(person);
      };
      if(employeeId){f.employee.value=employeeId;f.employee.onchange()}
    }
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||initial!==scope())return;
      const username=f.username.value.trim().toLowerCase();
      if(creating?!validPendingLogin(username):!/^[a-z][a-z0-9._-]{2,31}$/.test(username)){
        alert.textContent=creating&&f.employee.value?'Corregí el usuario previsto en Empleados antes de crear el enlace.':
          'Usá de 3 a 32 caracteres. Empezá con una letra y evitá espacios, puntos consecutivos o signos al final.';return;
      }
      if(app.data.profiles.some(p=>p.username?.toLowerCase()===username&&app.data.organizationMemberships.some(m=>m.user_id===p.id))){
        alert.textContent='Ya integra esta empresa. Usá Editar permisos en su tarjeta para cambiar el rol o reactivar la cuenta.';return;
      }
      if(creating&&(!f.person.value.trim()||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())||/\.(local|invalid)$/i.test(f.email.value.trim()))){
        alert.textContent='Completá el nombre y un correo de contacto válido.';return;
      }
      if(app.mode==='demo'){alert.textContent='Empresa de prueba. Las altas y los enlaces reales están deshabilitados.';return}
      busy=true;dialog.inert=true;alert.textContent='Validando el alta…';
      try{
        const {data,error}=creating?await action('create',{employee:f.employee.value||null,username,
          name:f.person.value.trim(),email:f.email.value.trim(),role:f.role.value}):
          await app.supabase.rpc('upsert_organization_member',{target_organization_id:org,target_username:username,
            new_role:f.role.value,new_active:f.active.checked,new_permission_overrides:{}});
        if(scope()!==initial||!dialog.contains(form))return;
        if(error)throw error;
        if(creating){
          if(!data||!/^[0-9a-f]{64}$/.test(data.token))throw Error('invalid');
          present(data,username,f.email.value.trim());void refresh();
        }else{
          close();await app.reload();app.notify('Usuario vinculado a la empresa');
        }
      }catch(error){
        alert.textContent=Object.hasOwn(messages,error.message)?messages[error.message]:
          error.code==='23514'?'Revisá el nombre, el correo y el rol elegidos.':'No pudimos confirmar el alta. Actualizá Equipo antes de reintentar.';
      }finally{busy=false;dialog.inert=false}
    };
    if(!dialog.open)dialog.showModal();
    (employeeId?f.email:creating?f.employee:f.username).focus();
  }
  function present(data,username,email){
    const initial=scope(),org=app.activeOrganization.id;
    dialog.innerHTML=`<header><h2 id="accessTitle">Invitación para @${esc(username)}</h2></header>
      <p>Enviá el enlace a ${esc(email)} o compartilo por un canal privado. Vence el ${esc(app.format.fmtDateTime(data.expires))} y se usa una sola vez. Al cerrar esta ventana ya no se mostrará.</p>
      <label>Enlace de activación<input readonly autocomplete="off" spellcheck="false"></label>
      <p role="status">La cuenta se activará cuando la persona defina su contraseña.</p>
      <footer><button class="btn btn-secondary" type="button" data-dismiss>Cerrar</button>
      <button type="button" class="btn btn-secondary" data-copy>Copiar enlace</button>
      <button type="button" class="btn btn-primary" data-mail>Enviar por correo</button></footer>`;
    const input=dialog.querySelector('input');
    input.value=new URL('activar.html#'+data.token,location.href).href;
    const mail=dialog.querySelector('[data-mail]');
    mail.onclick=async()=>{
      if(!initial||initial!==scope()||!confirm('¿Enviar el enlace de activación a '+email+'?'))return;
      mail.disabled=true;
      const status=dialog.querySelector('[role=status]');
      status.textContent='Enviando invitación…';
      const result=await sendAccess(app,{org,scope:'team',token:data.token});
      if(initial===scope()&&mail.isConnected){
        status.textContent=result.message;
        mail.disabled=result.ok;
      }
    };
    dialog.querySelector('[data-copy]').onclick=async()=>{
      const status=dialog.querySelector('[role=status]');
      try{await navigator.clipboard.writeText(input.value);status.textContent='Enlace copiado.'}
      catch{input.select();status.textContent='Copiá el enlace seleccionado.'}
    };
    requestAnimationFrame(()=>dialog.querySelector('[data-copy]')?.focus());
  }

  add.onclick=()=>open();
  host.onclick=async event=>{
    if(!scope()||busy)return;
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.prepare)return open('create',button.dataset.prepare);
    if(button.dataset.revoke){
      if(!confirm('¿Invalidar el enlace de activación? La ficha laboral se conserva.'))return;
      button.disabled=true;
      try{
        const {error}=await action('revoke',{id:button.dataset.revoke});
        if(error)throw error;
        app.notify('Enlace revocado');
      }catch{app.notify('No se pudo confirmar la revocación. Revisá la lista.')}
      finally{button.disabled=false}
    }
    await refresh();
  };
  dialog.onclick=event=>{
    if(busy)return;
    if(event.target.closest('[data-dismiss]'))close();
    const mode=event.target.closest('[data-mode]')?.dataset.mode;
    if(mode&&event.target.getAttribute('aria-pressed')!=='true')open(mode,'',dialog.querySelector('[name=username]').value);
  };
  dialog.oncancel=event=>{event.preventDefault();if(!busy)close()};
  window.addEventListener('sc:workspace',refresh);
  window.addEventListener('pagehide',clear);
  new MutationObserver(()=>{if($('appShell').hidden)clear()}).observe($('appShell'),{attributes:true,attributeFilter:['hidden']});
  void refresh();
}

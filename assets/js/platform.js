import {setupSimulation} from './saas-simulation.js?v=20261215a';
import {servicesSample} from './services-sample.js?v=20261214r';
import {industries, modules, suggestions, pilotProfile, healthSectors, allowed} from './industries.js';
import {baseApps,baseIds,suggestedPauses} from './module-store.js?v=20261214k';

export const sandboxes = {
  services:{name:'Servicios · Prueba',sectors:['software','services'],steps:[
    ['Oportunidades','Creá un negocio desde Crear y anotá su necesidad.'],
    ['Presupuestos','Guardá la propuesta, aprobala y marcala como enviada. Simulá la aceptación.'],
    ['Proyectos','Convertí la propuesta aceptada con un proyecto y revisá sus tareas.'],
    ['Administración','Prepará el comprobante desde el proyecto. Emitilo, registrá un anticipo y consultá el saldo en Reportes.']]},
  beauty:{name:'Estética · Prueba',sectors:['beauty','cosmetics'],steps:[
    ['Agenda','Reservá una cabina, confirmá el turno y finalizalo.'],
    ['Inventario','Cargá un producto y registrá una entrada de unidades.'],
    ['Punto de venta','Definí el precio, abrí caja, cobrá el producto y verificá el ticket.']]},
  cosmetics:{name:'Cosmética · Prueba',sectors:['cosmetics'],steps:[
    ['Inventario','Creá un producto con marca, presentación y lote.'],
    ['Compras','Agregá un proveedor, cotizá la solicitud y aprobá la compra.'],
    ['Recepción','Recibí el pedido y comprobá las unidades del lote.'],
    ['Punto de venta','Fijá un precio, abrí caja y verificá el descuento de stock al cobrar.']]},
  wine:{name:'Vinoteca · Prueba',sectors:['wine'],steps:[
    ['Inventario','Registrá un vino con su bodega, cepa, añada y mínimo.'],
    ['Compras','Cotizá y recibí botellas en el lote elegido.'],
    ['Punto de venta','Asigná un precio, abrí caja y cobrá una venta.'],
    ['Reposición','Consultá en Ayuda los lotes que alcanzaron el mínimo.']]},
  workshops:{name:'Taller · Prueba',sectors:['workshops'],steps:[
    ['Órdenes','Ingresá el trabajo, la persona responsable y el horario.'],
    ['Ejecución','Iniciá el trabajo y marcalo como listo para entregar.'],
    ['Entrega','Registrá la entrega y prepará el comprobante para el cliente.'],
    ['Administración','Emití el comprobante interno y registrá el pago.']]},
  medical:{name:'Consultorio general · Prueba',sectors:['practice'],steps:[
    ['Agenda','Reservá una consulta con la ficha ficticia y elegí el consultorio.'],
    ['Recepción','Confirmá el turno, registrá la llegada y finalizá la atención.'],
    ['Administración','Prepará el comprobante sin información clínica. Emitilo y registrá el pago.']]},
  practice:{name:'Oftalmología · Prueba',sectors:['ophthalmology','practice'],steps:[
    ['Agenda','Elegí Estudio oftalmológico con la ficha ficticia y asigná una sala.'],
    ['Recepción','Confirmá el turno, registrá la llegada y finalizá el estudio.'],
    ['Seguimiento','Reservá un control en otra fecha. No ingreses información clínica.']]}
};

export function showPilot(banner,key){
  const guide=document.createElement('details'),title=document.createElement('summary'),list=document.createElement('ol');
  guide.className='pilot-route';
  title.textContent='Recorrido de prueba · '+sandboxes[key].name.split(' · ')[0];
  for(const [label,instruction] of sandboxes[key].steps){
    const item=document.createElement('li'),heading=document.createElement('b');
    heading.textContent=label;
    item.append(heading,instruction);list.append(item);
  }
  guide.append(title,list);
  banner.querySelector('.pilot-route')?.remove();
  banner.append(guide);
}
export const plans={
  pilot:['Piloto',['agenda','orders','stock','sales']],
  base:['Base',[]],services:['Servicios',['agenda','orders']],
  retail:['Comercio',['stock','sales']],complete:['Integral',['agenda','orders','stock','sales']]
};
const $=id=>document.getElementById(id);
const names=keys=>keys.map(key=>modules[key].title).join(' · ')||'ERP base';
const links=()=>Object.entries(sandboxes).map(([id,box])=>
  `<a class="btn btn-secondary" target="_blank" rel="noopener noreferrer" href="./?sandbox=${id}${id==='services'?'&view=projects':''}">${box.name} ↗</a>`).join('');

export function sampleWorkspace(key,profile){
  const {sectors}=sandboxes[key],org='demo-'+key;
  const titles=['Dirección','Coordinación','Asistencia','Asesoría'];
  const [coordination,sales]=({
    wine:['Gestión de bodega','Ventas de salón'],services:['Coordinación de proyectos','Ventas de servicios'],
    workshops:['Jefatura de taller','Recepción de equipos'],cosmetics:['Gestión de tienda','Venta de cosméticos'],
    beauty:['Coordinación de cabinas','Venta de cosméticos']
  })[key]||['Coordinación de consultorios','Atención de consultas'];
  const roles=['Dirección general',coordination,'Recepción',sales];
  const employees=[
    ['Eva Lagos','Dirección','Directora','Coordina al equipo y define objetivos.',null],
    ['Pablo Díaz','Operaciones','Coordinador','Organiza horarios y recursos.',0],
    ['Sol Vera','Atención','Recepcionista','Recibe consultas y coordina reservas.',1],
    ['Martín Ruiz','Comercial','Asesor','Prepara propuestas y sigue oportunidades.',0]
  ];
  return {
    profiles:[profile],industry:{...pilotProfile(org),sectors,modules:suggestions(sectors),paused_modules:suggestedPauses(sectors)},
    staff_catalog:['position','title'].flatMap(kind=>(kind==='position'?roles:titles).map((label,i)=>({
      id:kind+'-'+i,organization_id:org,kind,label,active:true,revision:1,description:kind==='position'?employees[i][3]:''
    }))),
    employees:employees.map(([full_name,department,job_title,job_description,parent],index)=>({
      id:'emp-'+index,organization_id:org,full_name,department,job_title,job_description,
      position_id:'position-'+index,title_id:'title-'+index,
      manager_id:parent===null?null:'emp-'+parent,revision:1,active:true
    })),
    clients:[{id:org+'-person',organization_id:org,business_name:'Lucía Peralta · Prueba',status:'active',updated_at:new Date().toISOString()}],
    organizationMemberships:[{organization_id:org,role:'owner',active:true,user_id:profile.id}],
    ...(key==='services'?servicesSample(org,profile.id):{})
  };
}

export function onboarding(){
  const options=Object.values(industries).sort((a,b)=>a.title.localeCompare(b.title,'es'))
    .map(ind=>`<option value="${ind.id}">${ind.title}</option>`).join('');
  return `<form class="action-form" id="newOrganizationForm">
    <label>Nombre de la empresa<input name="name" required minlength="2" maxlength="120" placeholder="Ej. Estudio Norte"></label>
    <label>Identificador URL<input name="slug" required maxlength="90" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="estudio-norte"></label>
    <label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>
    <label>Actividad principal<select required name="activity"><option value="">Elegí un rubro</option>${options}</select></label>
    <p class="sc-summary" data-setup aria-live="polite">Creá un espacio independiente con su propio equipo y registros.</p>
    <label class="sc-confirm"><input type="checkbox" name="accept" required>Confirmo la creación de una empresa real con los módulos indicados.</label>
    <div class="form-actions"><button type="button" class="btn btn-secondary" data-close="actionModal">Cancelar</button>
      <button type="submit" class="btn btn-primary">Crear empresa</button></div></form>
      <details class="sc-summary"><summary>Probar un rubro con datos ficticios</summary>${sampleLinks()}</details>`;
}
export function bindOnboarding(app,form,onCreated){
  const fields=form.elements;
  fields.activity.onchange=()=>{
    fields.accept.checked=false;
    const features=suggestions([fields.activity.value]);
    const pause=suggestedPauses([fields.activity.value]);
    form.querySelector('[data-setup]').textContent='Módulos iniciales · '+names(features)+
      (features.includes('stock')?' · Compras':'')+(features.includes('sales')?' · Punto de venta':'')+
      ' · Gestión con '+baseIds.filter(k=>!pause.includes(k)).map(k=>baseApps[k].title).join(', ')+
      '. Vas a ser propietario. Podés personalizar el perfil después del alta. Sin cargos en el piloto.';
  };
  fields.name.oninput=()=>{
    if(fields.slug.dataset.edited)return;
    fields.slug.value=fields.name.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
      .replace(/[^a-z0-9]+/g,'-').slice(0,90).replace(/^-|-$/g,'');
  };
  fields.slug.oninput=()=>{fields.slug.dataset.edited='yes'};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!app.canOperatePlatform()||form.inert)return;
    const activity=fields.activity.value;
    form.inert=true;
    let result;
    try{result=await app.supabase.rpc('create_guided_organization',{
      new_name:fields.name.value.trim(),new_slug:fields.slug.value,new_currency:fields.currency.value,
      activity,features:suggestions([activity])
    })}catch{return app.notify('No se confirmó el alta. Actualizá SC Admin antes de volver a intentarlo.')}
    finally{form.inert=false}
    if(!form.isConnected||!app.canOperatePlatform())return;
    if(result.error)return app.notify(result.error.code==='23505'?'Ese identificador ya está en uso.':'No se pudo crear la empresa. Revisá los datos y permisos.');
    onCreated(result.data);
  };
}

export function sampleLinks(){
  return `<p>Usá una empresa de prueba para recorrer cada rubro. El contenido queda separado por actividad en este navegador.</p>
    <div class="sc-actions">${links()}</div>`;
}
function subscription(row,index,esc,today){
  const review=row.review_on;
  const label=review?(review<=today?'Revisión pendiente':'Próxima revisión')+' · '+review.split('-').reverse().join('/'):'Sin fecha de revisión';
  const last=row.last_event;
  const activity={created:'Alta de empresa',plan:'Cambio de plan',subscription:'Cambio de suscripción'};
  return `<details class="sc-subscription">
    <summary>Suscripción · ${row.seats?Number(row.users)+' de '+Number(row.seats)+' usuarios':'Sin cupo definido'} · ${esc(label)}</summary>
    <form data-subscription="${index}">
      <label>Cupo de usuarios<input type="number" min="${Math.max(1,Number(row.users))}" max="100000" name="seats" placeholder="Sin límite" value="${esc(row.seats??'')}"></label>
      <label>Revisar el<input type="date" name="review" value="${esc(review||'')}"></label>
      <label>Acceso<select name="state"><option value="active">Activa</option><option value="suspended" ${row.status==='suspended'?'selected':''}>Suspendida</option></select></label>
      <button class="btn btn-secondary" type="submit" disabled>Guardar suscripción</button>
    </form>
    <p>El cupo incluye a los propietarios. La fecha genera un aviso aquí. La suspensión es manual.</p>
    ${last?`<small>Último cambio · ${esc(activity[last.action]||'Actualización')} · ${esc(new Date(last.at).toLocaleDateString('es-AR'))}</small>`:''}
  </details>`;
}

const normalizeName=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const atCapacity=row=>row.status==='active'&&row.seats!=null&&row.users>=row.seats;
function bindAccounts(app,root,accounts,today){
  const filters=root.querySelector('[data-account-filters]'), fields=filters.elements;
  const items=[...root.querySelectorAll('.sc-account')];
  function filter(){
    const needle=normalizeName(fields.search.value),state=fields.state.value;
    let shown=0;
    items.forEach((item,i)=>{
      const row=accounts[i];
      const matches=state==='due'?row.review_on&&row.review_on<=today:
        state==='full'?atCapacity(row):!state||state===row.status;
      item.hidden=!(matches&&(!fields.plan.value||fields.plan.value===row.plan)&&normalizeName(row.name).includes(needle));
      if(!item.hidden)shown++;
    });
    root.querySelector('[data-count]').textContent=shown?`Mostrando ${shown} de ${items.length} cuentas`:'Sin coincidencias. Probá con otro filtro.';
  }
  filters.oninput=filter;
  filters.onsubmit=event=>event.preventDefault();
  filters.onreset=()=>setTimeout(filter,0);
  filter();
  items.forEach((item,i)=>{
    const history=item.querySelector('[data-history]'),list=history.querySelector('ol');
    history.ontoggle=async()=>{
      if(!history.open||history.dataset.busy||!app.canOperatePlatform())return;
      history.dataset.busy='1';
      list.textContent='Consultando movimientos…';
      try{
        const {data,error}=await app.supabase.rpc('sc_account_history',{target:accounts[i].id});
        if(error||!Array.isArray(data))throw Error();
        if(!item.isConnected||!app.canOperatePlatform())return;
        list.textContent=data.length?'':'Todavía no hay cambios registrados.';
        for(const event of data){
          const line=document.createElement('li');
          const change=event.action==='plan'?`Plan · ${plans[event.before]?.[0]} → ${plans[event.after]?.[0]}`:
            event.action==='created'?'Alta de empresa':
            `${event.status==='active'?'Activa':'Suspendida'} · ${event.seats?event.seats+' lugares':'Sin cupo'} · ${event.review?'Revisión '+event.review.split('-').reverse().join('/'):'Sin revisión'}`;
          line.textContent=`${change} · ${event.actor||'SC'} · ${new Date(event.at).toLocaleString('es-AR')}`;
          list.append(line);
        }
      }catch{list.textContent='No se pudo consultar el historial. Cerralo y volvé a abrirlo.'}
      finally{delete history.dataset.busy}
    };
  });
}

function companyModules(row,index){
  if(!Array.isArray(row.paused_modules)||!Array.isArray(row.excluded_modules))return '';
  const live=baseIds.filter(key=>!row.paused_modules.includes(key));
  const editable=!row.internal&&row.status!=='archived';
  return `<details class="sc-entitlements">
    <summary>Gestión · ${live.length} de ${baseIds.length} módulos activos</summary>
    <p>${editable?'Marcá las opciones incluidas en el plan. Para retirar una, el propietario debe pausarla primero. Habilitar una opción no la activa.':'Módulos de gestión de la empresa.'}</p>
    <form data-limits-for="${index}">
      <div class="entitlement-list">${baseIds.map(key=>`<label>
        <input type="checkbox" value="${key}" ${row.excluded_modules.includes(key)?'':'checked'} ${!editable||live.includes(key)?'disabled':''}>
        <span>${baseApps[key].title}<small> · ${live.includes(key)?'Activo':row.excluded_modules.includes(key)?'Fuera del plan':'Pausado'}</small></span>
      </label>`).join('')}</div>
      ${editable?'<button type="submit" class="btn btn-secondary" disabled>Guardar acceso del plan</button>':''}
    </form></details>`;
}

export function renderPlatform(app,accounts,refresh){
  const root=$('platformView'),esc=app.format.esc;
  const home=accounts.find(row=>row.internal);
  if(!home||!app.canOperatePlatform()){root.replaceChildren();return}
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:app.activeOrganization.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
  const clients=accounts.filter(item=>!item.internal);
  root.innerHTML=`<div class="lab-options lab-tabs" role="group" aria-label="Secciones de SC Admin">
    <button type="button" data-mode-sc="accounts" aria-pressed="true">Empresas y planes</button>
    <button type="button" data-mode-sc="simulation" aria-pressed="false">Simulación comercial</button></div>
    <div class="sc-platform">
    <section>
      <div class="industry-line"><h2>${esc(home.name)}</h2>
      <button type="button" class="btn btn-primary" data-own>Gestionar mi empresa</button></div>
      <p>Desde SC administrás las altas, los planes y los accesos de cada empresa.</p>
      <div class="sc-metrics">${[['Empresas activas',clients.filter(c=>c.status==='active').length],['Suspendidas',clients.filter(c=>c.status==='suspended').length],['Para revisar',clients.filter(c=>c.review_on&&c.review_on<=today).length],['Cupo completo',clients.filter(atCapacity).length]].map(([label,total])=>`<div><b>${total}</b>${label}</div>`).join('')}</div>
      <div class="sc-actions"><button type="button" class="btn btn-secondary" data-new-company>Nueva empresa</button>
      <button type="button" class="btn btn-secondary" data-reload>Actualizar</button></div>
    </section>
    <section><h2>Empresas y planes</h2><p>${accounts.length===1?'1 cuenta':accounts.length+' cuentas'} · Los planes del piloto definen módulos disponibles. No generan cargos.</p>
      <form data-account-filters role="search" aria-label="Filtrar empresas">
        <label>Empresa<input type="search" name="search" placeholder="Buscar por nombre"></label>
        <label>Estado o aviso<select name="state"><option value="">Todos</option><option value="active">Activa</option><option value="suspended">Suspendida</option><option value="archived">Archivada</option><option value="due">Para revisar</option><option value="full">Cupo completo</option></select></label>
        <label>Plan<select name="plan"><option value="">Todos</option>${Object.entries(plans).map(([id,[label]])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
        <button type="reset" class="btn btn-secondary">Limpiar filtros</button>
      </form><p role="status" data-count></p>
      ${accounts.map((row,i)=>`<article class="sc-account">
        <div><b>${esc(row.name)}</b><p>${row.internal?'Empresa propia':'Empresa'} · ${Number(row.users)===1?'1 integrante':Number(row.users)+' integrantes'} · ${esc(row.status==='active'?'Activa':row.status==='suspended'?'Suspendida':'Archivada')}</p>
          <small>Operación · ${esc(names(row.modules))}${row.purchases_enabled?' · Compras':''}${row.pos_enabled&&row.modules.includes('sales')?' · Punto de venta':''}</small>
          ${atCapacity(row)?'<strong class="sc-flag">Cupo completo</strong>':''}
          ${row.review_on&&row.review_on<=today?'<strong class="sc-flag">Revisión pendiente</strong>':''}</div>
        ${row.internal?'<strong>Uso interno</strong>':row.status==='archived'?'':`<form data-index="${i}">
          <label>Plan de ${esc(row.name)}<select name="plan">${Object.entries(plans).map(([id,[label,included]])=>
          `<option value="${id}" ${id===row.plan?'selected':''} ${id==='pilot'||row.modules.some(key=>!included.includes(key))?'disabled':''}>${label}</option>`).join('')}</select></label>
          <button type="submit" class="btn btn-secondary" disabled>Aplicar plan</button>
          <small aria-live="polite">${esc(names(plans[row.plan][1]))}</small>
        </form>${subscription(row,i,esc,today)}`}
        ${companyModules(row,i)}
        <details data-history><summary>Historial de cambios · últimos 20</summary><ol aria-live="polite"></ol></details>
      </article>`).join('')}
      ${accounts.length>1?'<p>Para bajar de plan, primero el propietario debe desactivar los módulos que queden fuera.</p>':''}
    </section>
    <section><h2>Empresas de prueba</h2>${sampleLinks()}</section></div><section class="saas-lab" aria-label="Ensayo de suscripciones" data-saas hidden></section>`;
  setupSimulation(app,root,clients,plans,today);
  bindAccounts(app,root,accounts,today);
  root.querySelector('[data-own]').onclick=()=>home.id===app.activeOrganization.id?app.setView('dashboard'):app.switchOrganization(home.id);
  root.querySelector('[data-new-company]').onclick=()=>$('newOrganizationBtn').click();
  root.querySelector('[data-reload]').onclick=refresh;
  for(const form of root.querySelectorAll('form[data-limits-for]')){
    const row=accounts[form.dataset.limitsFor],save=form.querySelector('button');
    if(!save)continue;
    const changed=()=>[...form.querySelectorAll('input')].filter(el=>el.checked!==el.defaultChecked);
    form.onchange=()=>{save.disabled=!changed().length};
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!app.canOperatePlatform()||form.inert||save.disabled)return;
      const detail=changed().map(el=>(el.checked?'Incluir ':'Retirar ')+baseApps[el.value].title);
      if(!confirm(row.name+' · '+detail.join(', ')+'. ¿Guardar sin generar cargos?'))return;
      form.inert=true;
      try{
        const excluded=[...form.querySelectorAll('input:not(:checked)')].map(el=>el.value);
        const {error}=await app.supabase.rpc('sc_set_module_limits',{target:row.id,excluded,expected_revision:row.revision});
        if(error)throw error;
        app.notify('Acceso del plan actualizado.');
      }catch{app.notify('Revisá los módulos activos, la revisión y los permisos.')}
      finally{form.inert=false}
      if(form.isConnected&&app.canOperatePlatform())await refresh();
    };
  }
  for(const form of root.querySelectorAll('[data-subscription]')){
    const row=accounts[form.dataset.subscription],fields=form.elements;
    form.oninput=()=>{form.querySelector('button').disabled=false};
    form.onsubmit=async event=>{
      event.preventDefault();
      if(form.inert||!app.canOperatePlatform())return;
      const state=fields.state.value;
      if(state!==row.status&&!confirm((state==='suspended'?'¿Suspender el acceso de todo el equipo de ':'¿Reactivar el acceso de ')+row.name+'?'))return;
      form.inert=true;
      try{
        const {error}=await app.supabase.rpc('sc_change_subscription',{target:row.id,
          seat_limit:fields.seats.value?Number(fields.seats.value):null,next_review:fields.review.value||null,
          new_status:state,expected_revision:row.subscription_revision});
        if(error)throw error;
        app.notify('Suscripción actualizada.');
      }catch(error){
        app.notify(error.message==='sc_seat_limit'?'El cupo debe cubrir a los integrantes activos.':'No se confirmó el cambio. Revisá el estado actualizado.');
      }finally{form.inert=false}
      if(form.isConnected&&app.canOperatePlatform())await refresh();
    };
  }
  for(const form of root.querySelectorAll('form[data-index]')){
    const row=accounts[form.dataset.index],select=form.elements.plan;
    select.onchange=()=>{
      form.querySelector('small').textContent=names(plans[select.value][1]);
      form.querySelector('button').disabled=row.plan===select.value;
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!app.canOperatePlatform()||form.inert||!confirm('¿Aplicar el plan '+plans[select.value][0]+' a '+row.name+'?'))return;
      form.inert=true;
      try{
        const {error}=await app.supabase.rpc('sc_set_plan',{target:row.id,code:select.value,expected_revision:row.revision});
        if(error)throw error;
        app.notify('Plan actualizado sin cargos.');
      }catch{app.notify('Revisá permisos y módulos activos. Se actualizará la lista.')}
      finally{form.inert=false}
      if(form.isConnected&&app.canOperatePlatform())await refresh();
    };
  }
}

export function renderPriorities(app,internal){
  const root=$('scPriority'),org=app.activeOrganization,profile=app.data.industry;
  root.replaceChildren();root.hidden=true;
  if(!org||!profile)return;
  const actions=[];
  if(internal&&app.hasPermission('crm.view')){
    const day=new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
    const pending=app.data.prospects.filter(p=>app.stageType(p.status)==='open'&&p.next_followup&&p.next_followup<=day).length;
    actions.push(['followups',pending?'Seguimientos para hoy o vencidos · '+pending:'Revisar seguimientos'],['pipeline','Ver pipeline']);
    if(app.hasPermission('quotes.view'))actions.push(['budgets','Preparar presupuesto']);
    if(app.hasPermission('projects.view'))actions.push(['projects','Proyectos']);
  }
  const clinical=app.mode==='demo'&&['127.0.0.1','localhost'].includes(location.hostname)
    &&allowed(app,'agenda')&&profile.sectors.some(id=>healthSectors.includes(id)||id==='beauty');
  if(!clinical&&!actions.length)return;
  root.hidden=false;
  root.innerHTML=`<strong>${internal?'Gestión comercial':'Digitalización de prueba'}</strong>
    <div class="sc-actions">${actions.map(([view,label])=>`<button class="btn btn-secondary" type="button" data-target="${view}">${label}</button>`).join('')}
      ${clinical?'<a class="btn btn-secondary" href="./clinical-demo.html" target="_blank" rel="noopener noreferrer">Leer ficha ficticia ↗</a>':''}</div>`;
  root.onclick=event=>{
    const view=event.target.closest('[data-target]')?.dataset.target;
    if(view)app.setView(view);
  };
}

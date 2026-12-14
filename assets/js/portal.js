import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm';

const $=id=>document.getElementById(id);
const cfg=window.SC_CONFIG;
const api=cfg?.SUPABASE_URL&&cfg?.SUPABASE_PUBLISHABLE_KEY?createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY,{
  auth:{storageKey:'sc-portal',persistSession:false,detectSessionInUrl:false,autoRefreshToken:false}
}):null;
const sections={
  projects:['Proyectos','Entrega'],quotes:['Presupuestos','Válido hasta'],
  billing:['Comprobantes internos','Emisión'],support:['Soporte','Fecha objetivo'],orders:['Órdenes de trabajo','Inicio previsto']
};
const statuses={
  planned:'Planificado',in_progress:'En curso',waiting:'En espera',review:'En revisión',completed:'Finalizado',
  cancelled:'Cancelado',enviada:'Enviado',aceptada:'Aceptado',rechazada:'Rechazado',vencida:'Vencido',
  issued:'Emitido',partially_paid:'Pago parcial',paid:'Pagado',overdue:'Vencido',
  open:'Abierto',working:'En atención',resolved:'Resuelto',pending:'Requiere tu decisión',approved:'Aprobada',declined:'Rechazada'
};
let accounts=[],factor,closed=false,refreshing=false,timer;
function node(tag,content,css){
  const el=document.createElement(tag);
  if(content!=null)el.textContent=content;
  if(css)el.className=css;
  return el;
}
function card(key,rows){
  const [title,dateLabel]=sections[key],section=node('section',null,'card'),head=node('div',null,'card-head');
  head.append(node('h2',title),node('span',rows.length));
  section.append(head);
  if(!rows.length)section.append(node('p','Todavía no hay registros compartidos.'));
  for(const row of rows){
    const article=node('article'),item=node('div',null,'item');
    article.append(node('b',row.title||title),node('span',statuses[row.status]||'En revisión','status'));
    if(row.date)item.append(node('span',dateLabel+' · '+row.date.split('-').reverse().join('/')));
    if(Number.isFinite(row.amount)&&/^[A-Z]{3}$/.test(row.currency)){
      item.append(node('strong',new Intl.NumberFormat('es-AR',{style:'currency',currency:row.currency,currencyDisplay:'code'}).format(row.amount)));
    }
    if(key==='projects'){
      const progress=node('progress');
      progress.max=100;progress.value=Number(row.progress)||0;
      progress.setAttribute('aria-label','Avance de '+row.title);
      item.append(node('strong',progress.value+'%'),progress);
    }
    if(key==='orders'){
      item.append(node('span',row.time+' · '+row.minutes+' min'));
      if(row.status==='pending')for(const accept of [true,false]){
        const button=node('button',accept?'Aprobar':'Rechazar',accept?'btn btn-primary':'btn btn-secondary');
        button.type='button';
        button.onclick=async()=>{
          if(closed||refreshing||!article.isConnected||!confirm((accept?'¿Aprobar':'¿Rechazar')+' el trabajo «'+row.title+'»? Esta decisión queda registrada.'))return;
          item.inert=true;
          const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
          try{
            const {error}=await api.rpc('review_order',{job:row.id,expected:row.revision,accept}).abortSignal(controller.signal);
            if(error)throw error;
            if(!closed)await refresh();
          }catch{
            if(!closed)$('feedback').textContent='No pudimos confirmar la decisión. Actualizá antes de volver a intentar.';
          }finally{clearTimeout(timeout);item.inert=false}
        };
        item.append(button);
      }
    }
    article.append(item);section.append(article);
  }
  return section;
}
function clearRecords(){
  accounts=[];
  $('accounts').replaceChildren();
  $('records').replaceChildren();
  $('title').textContent='Mi cuenta';
  $('selector').hidden=true;
}
function render(){
  const account=accounts[$('accounts').selectedIndex];
  $('records').replaceChildren();
  if(!account){
    $('feedback').textContent='No hay accesos vigentes para esta cuenta. Consultá al responsable de tu empresa.';
    return;
  }
  $('title').textContent=account.client+' · '+account.company;
  $('feedback').textContent=(account.orders?'Podés decidir órdenes pendientes':'Solo lectura')+' · Hasta 30 registros por sección · Acceso hasta el '+new Date(account.expires_at).toLocaleDateString('es-AR');
  for(const key of Object.keys(sections)){
    if(Array.isArray(account[key]))$('records').append(card(key,account[key]));
  }
}
async function refresh(){
  if(closed||refreshing)return;
  clearTimeout(timer);
  refreshing=true;
  $('refresh').disabled=true;
  const previous=$('accounts').selectedOptions[0]?.textContent;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const {data,error}=await api.rpc('client_portal').abortSignal(controller.signal);
    if(closed)return;
    if(error||!Array.isArray(data))throw Error();
    clearRecords();
    accounts=data;
    $('selector').hidden=accounts.length<=1;
    for(const account of accounts){
      const label=account.client+' · '+account.company;
      $('accounts').add(new Option(label,label,false,label===previous));
    }
    render();
  }catch{
    clearRecords();
    $('feedback').textContent='No pudimos actualizar tu acceso. Reintentá o volvé a iniciar sesión.';
  }finally{
    clearTimeout(timeout);
    refreshing=false;
    $('refresh').disabled=false;
    if(!closed)timer=setTimeout(refresh,60000);
  }
}
async function enter(){
  $('login').hidden=true;
  $('workspace').hidden=false;
  $('feedback').textContent='Consultando tus registros…';
  $('title').focus();
  await refresh();
}
function showExit(){
  $('leave').hidden=false;
  $('internal').hidden=true;
}
$('credentials').onsubmit=async event=>{
  event.preventDefault();
  const button=event.currentTarget.querySelector('button');
  button.disabled=true;
  $('message').textContent='Comprobando acceso…';
  try{
    const {error}=await api.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
    if(error)throw error;
    showExit();
    const {data,error:mfaError}=await api.auth.mfa.getAuthenticatorAssuranceLevel();
    if(mfaError||!data)throw Error();
    $('message').textContent='';
    if(data.nextLevel==='aal2'&&data.currentLevel!=='aal2'){
      const factors=await api.auth.mfa.listFactors();
      factor=factors.data?.totp.find(f=>f.status==='verified');
      if(!factor)throw Error();
      $('credentials').hidden=true;
      $('verify').hidden=false;
      $('code').focus();
    }else await enter();
  }catch{
    $('message').textContent='No pudimos validar el acceso. Revisá tu correo y contraseña o consultá al administrador.';
  }finally{$('password').value='';button.disabled=false}
};
$('verify').onsubmit=async event=>{
  event.preventDefault();
  const button=event.currentTarget.querySelector('button');
  button.disabled=true;
  try{
    const {error}=await api.auth.mfa.challengeAndVerify({factorId:factor.id,code:$('code').value});
    if(error)throw error;
    await enter();
  }catch{$('message').textContent='No se pudo validar el código. Probá con uno nuevo.'}
  finally{$('code').value='';button.disabled=false}
};
function closeView(){
  closed=true;
  clearTimeout(timer);
  clearRecords();
  $('workspace').hidden=true;
  $('credentials').reset();
  $('verify').reset();
}
$('leave').onclick=async()=>{
  closeView();
  try{await api.auth.signOut({scope:'local'})}finally{location.replace('./portal.html')}
};
addEventListener('pagehide',closeView);
addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!$('workspace').hidden)refresh();
});
$('refresh').onclick=refresh;
$('accounts').onchange=render;
$('credentials').querySelector('button').disabled=!api;
$('message').textContent=api?'':'El portal no está disponible. Consultá al administrador.';

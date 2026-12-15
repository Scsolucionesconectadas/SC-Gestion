import {accent,validLogo} from './brand.js?v=20261214zd';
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
let accounts=[],factor,closed=false,refreshing=false,timer,expiry;
const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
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
      const money=new Intl.NumberFormat('es-AR',{style:'currency',currency:row.currency,currencyDisplay:'code'});
      item.append(node('strong',money.format(row.amount)));
      if(key==='billing'&&Number.isFinite(row.balance))item.append(node('span',row.balance>0?'Saldo pendiente · '+money.format(row.balance):'Sin saldo pendiente','balance'));
    }
    if(key==='projects'){
      const progress=node('progress');
      progress.max=100;progress.value=Number(row.progress)||0;
      progress.setAttribute('aria-label','Avance de '+row.title);
      item.append(node('strong',progress.value+'%'),progress);
    }
    if(key==='support'&&Array.isArray(row.replies)&&row.replies.length){
      const thread=node('details');
      thread.append(node('summary','Respuestas del equipo · '+row.replies.length));
      for(const reply of row.replies){
        const stamp=new Date(reply.sent_at).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'});
        thread.append(node('small',stamp),node('p',reply.body));
      }
      item.append(thread);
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
function portalBrand(account){
  const brand=account?.brand,root=document.querySelector('.brand');
  root.querySelector('img').src=validLogo(brand?.logo)?brand.logo:'./assets/img/sc-isotipo-color.webp';
  root.querySelector('img').hidden=Boolean(brand&&!validLogo(brand.logo));
  root.querySelector('span').textContent=brand?account.company:'SC Gestión';
  if(brand)document.documentElement.style.setProperty('--blue',accent(brand.color));
  else document.documentElement.style.removeProperty('--blue');
}
function clearRecords(){
  portalBrand();
  clearTimeout(expiry);
  accounts=[];
  $('filters').hidden=true;
  $('section').replaceChildren();
  $('query').value='';
  $('accounts').replaceChildren();
  $('records').replaceChildren();
  $('title').textContent='Mi cuenta';
  $('selector').hidden=true;
}
function render(section='',query=''){
  const account=accounts[$('accounts').selectedIndex];
  $('records').replaceChildren();
  if(!account){
    $('feedback').textContent='No hay accesos vigentes para esta cuenta. Consultá al responsable de tu empresa.';
    return;
  }
  portalBrand(account);
  $('title').textContent=account.client+' · '+account.company;
  $('feedback').textContent=(account.orders?'Podés decidir órdenes pendientes':'Solo lectura')+' · Hasta 30 registros por sección · Acceso hasta el '+new Date(account.expires_at).toLocaleDateString('es-AR');
  const keys=Object.keys(sections).filter(key=>Array.isArray(account[key]));
  $('section').replaceChildren(new Option('Todas las secciones',''),...keys.map(key=>new Option(sections[key][0]+' · '+account[key].length,key)));
  $('section').value=keys.includes(section)?section:'';
  $('query').value=query;
  $('filters').hidden=!keys.length;
  filterRecords();
}
function filterRecords(){
  const account=accounts[$('accounts').selectedIndex];
  if(!account)return;
  const query=normalize($('query').value),section=$('section').value;
  $('records').replaceChildren();
  for(const key of Object.keys(sections)){
    if(!Array.isArray(account[key])||(section&&key!==section))continue;
    const matches=account[key].filter(row=>normalize([row.title,statuses[row.status],row.date,...(key==='support'?(row.replies||[]).map(reply=>reply.body):[])].join(' ')).includes(query));
    if(matches.length||!query)$('records').append(card(key,matches));
  }
  if(!$('records').children.length){
    const empty=node('p',query?'Sin coincidencias. Probá con otro nombre o estado.':'Tu proveedor no tiene secciones activas para compartir.','card');
    empty.setAttribute('role','status');
    $('records').append(empty);
  }
}
function expire(){
  clearTimeout(expiry);
  if(!accounts.length||closed)return;
  const remaining=Math.min(...accounts.map(a=>Date.parse(a.expires_at)))-Date.now();
  if(remaining>0){expiry=setTimeout(expire,Math.min(remaining,2147483647));return}
  clearRecords();
  $('feedback').textContent='Venció un acceso. Actualizando cuentas…';
  void refresh();
}
async function refresh(){
  if(closed||refreshing)return;
  clearTimeout(timer);
  refreshing=true;
  $('refresh').disabled=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const {data,error}=await api.rpc('client_portal').abortSignal(controller.signal);
    if(closed)return;
    if(error||!Array.isArray(data))throw Error();
    const previous=$('accounts').value,section=$('section').value,query=$('query').value;
    clearRecords();
    accounts=data.filter(a=>Date.parse(a.expires_at)>Date.now());
    $('selector').hidden=accounts.length<=1;
    for(const account of accounts){
      const label=account.client+' · '+account.company;
      const id=account.access_id||label;
      $('accounts').add(new Option(label,id,false,id===previous));
    }
    if(previous&&$('accounts').value===previous)render(section,query);else render();
    expire();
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
$('accounts').onchange=()=>render();
$('section').onchange=$('query').oninput=filterRecords;
$('reset').onclick=()=>{render();$('query').focus()};
$('credentials').querySelector('button').disabled=!api;
$('message').textContent=api?'':'El portal no está disponible. Consultá al administrador.';

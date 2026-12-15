import {records,canReadRecord} from './record-rules.js';
import {mountWorkLog} from './work-records.js?v=20261214zc';

export function openRecord(app,button,area,row,caption){
  if(!row||!button?.isConnected||!canReadRecord(app,area,row,false))return;
  const dlg=document.createElement('dialog');
  const {esc}=app.format;
  dlg.className='work-dialog record-dialog';
  dlg.setAttribute('aria-labelledby','recordName');
  dlg.innerHTML=`<header><div><span class="eyebrow">${records[area].label}</span>
    <h2 id="recordName">${esc(caption)}</h2></div>
    <button type="button" class="btn btn-secondary">Cerrar</button></header>
    <div class="work-body"><section></section></div>`;
  (button.closest('dialog,.view,#actionBody')||button.parentElement).append(dlg);
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclick=dlg.onsubmit=e=>e.stopPropagation();
  dlg.onclose=()=>{dlg.remove();if(button.isConnected)button.focus({preventScroll:true})};
  const user=app.currentUser.id,view=app.activeView;
  dlg.stillAllowed=()=>app.currentUser?.id===user&&app.activeView===view&&canReadRecord(app,area,row,false);
  dlg.showModal();
  mountWorkLog(app,dlg.querySelector('section'),area,row);
  return dlg;
}

export async function openMention(app,area,id){
  if(!Object.hasOwn(records,area)||!app.supabase)return;
  const org=app.activeOrganization.id,user=app.currentUser.id;
  const {data:row,error}=await app.supabase.from(records[area].table).select('*')
    .eq('organization_id',org).eq('id',id).maybeSingle();
  if(org!==app.activeOrganization?.id||user!==app.currentUser?.id)return;
  if(error||!row||!canReadRecord(app,area,row,false))return app.notify('El registro ya no está disponible.');
  openRecord(app,document.getElementById('notificationBtn'),area,row,
    row.internal_number||row.full_name||row.title||row.subject||row.register||'Registro '+row.id.slice(0,8));
}

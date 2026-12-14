import {depotOf} from './operation-data.js?v=20261214q';

export function mountDepots(app,body,{items,leads},save,write){
  const org=app.activeOrganization.id,esc=app.format.esc;
  const members=new Set(app.data.organizationMemberships.filter(m=>m.organization_id===org&&m.active).map(m=>m.user_id));
  const team=app.data.profiles.filter(p=>members.has(p.id)&&p.active!==false);
  const manage=write&&app.currentMembership.role==='owner';
  const panel=document.createElement('div');
  panel.className='depot-panel';
  const groups=new Map();
  for(const item of items){
    const depot=depotOf(item),k=depot.trim().toLowerCase();
    if(!groups.has(k))groups.set(k,{depot,count:0,total:0});
    const g=groups.get(k);g.count++;g.total+=item.units;
  }
  panel.innerHTML='<button class="btn btn-secondary" type="button" aria-expanded="false" aria-controls="depotAssignments">Depósitos y responsables · '+groups.size+'</button><div id="depotAssignments" hidden></div>';
  const toggle=panel.firstChild,content=panel.lastChild;
  toggle.onclick=()=>{content.hidden=!content.hidden;toggle.setAttribute('aria-expanded',String(!content.hidden))};
  for(const [k,g] of groups){
    const lead=leads.find(l=>l.depot.trim().toLowerCase()===k);
    const line=document.createElement('div');
    line.innerHTML=`<span><b>${esc(g.depot)}</b> · ${g.count} posiciones · ${g.total} u.</span>`;
    if(manage){
      const form=document.createElement('form');
      form.innerHTML=`<label>Responsable<select required name="lead"><option value="">Elegí una persona</option>
        ${team.map(p=>`<option value="${esc(p.id)}" ${p.id===lead?.user_id?'selected':''}>${esc(p.full_name)}</option>`).join('')}</select></label>
        <button class="btn btn-secondary">Asignar</button>${lead?'<button type="button" class="btn btn-secondary">Quitar</button>':''}`;
      const assign=user=>save(async()=>{
        if(app.activeOrganization.id!==org||app.currentMembership.role!=='owner'||(user&&!members.has(user)))throw {code:'42501'};
        if(app.mode==='demo'){
          const list=app.data.depot_leads??=[];
          if(!lead)list.push({id:crypto.randomUUID(),organization_id:org,depot:g.depot,user_id:user});
          else if(user)lead.user_id=user;
          else app.data.depot_leads=list.filter(l=>l.id!==lead.id);
          app.saveDemo();
        }else{
          const table=app.supabase.from('depot_leads');
          const query=lead?(user?table.update({user_id:user}):table.delete()).eq('id',lead.id).eq('organization_id',org).eq('user_id',lead.user_id):
            table.insert({organization_id:org,depot:g.depot,user_id:user});
          const {error}=await query.select('id').single();
          if(error)throw error;
        }
      },'Responsable actualizado.');
      form.onsubmit=e=>{e.preventDefault();assign(form.elements.lead.value)};
      if(lead)form.querySelector('[type=button]').onclick=()=>{if(confirm('¿Quitar al responsable del depósito?'))assign(null)};
      line.append(form);
    }else line.firstChild.append(' · '+(team.find(p=>p.id===lead?.user_id)?.full_name||'Sin responsable disponible'));
    content.append(line);
  }
  body.querySelector('[data-stock-search]').closest('section').prepend(panel);
}

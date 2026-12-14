const canRead=app=>app.currentMembership?.role==='owner'&&app.currentMembership.active&&
  app.currentProfile?.active&&app.hasPermission('projects.view')&&app.hasPermission('billing.view');
const cents=n=>Math.round(Number(n)*100);
const forProject=(p,r)=>r.organization_id===p.organization_id&&r.project_id===p.id;

export function projectSummary(project,entries,costs,expenses){
  const snapshots=new Map(costs.filter(c=>forProject(project,c)).map(c=>[c.entry_id,c]));
  let labor=0,spending=0,other=0;
  const missing=[];
  for(const entry of entries){
    if(!forProject(project,entry)||entry.review_state!=='approved')continue;
    const cost=snapshots.get(entry.id);
    if(!cost)missing.push(entry);
    else if(cost.currency!==project.currency)other++;
    else labor+=cents(cost.amount);
  }
  for(const row of expenses){
    if(!forProject(project,row)||row.voided)continue;
    if(row.currency!==project.currency)other++;
    else spending+=cents(row.amount)-cents(row.credited_amount||0);
  }
  const budget=project.budget==null?null:cents(project.budget);
  const margin=missing.length||other||budget==null?null:budget-labor-spending;
  return {budget,margin,labor,spending,other,missing};
}

// Match the server's first valuation at approval or on adding a missing rate.
export function priceDemo(data,org){
  const costs=data.project_time_costs??=[];
  const rates=(data.project_hour_rates||[]).filter(r=>r.organization_id===org)
    .sort((a,b)=>b.valid_from.localeCompare(a.valid_from));
  for(const e of data.projectTimeEntries||[]){
    if(e.organization_id!==org||e.review_state!=='approved'||costs.some(c=>c.entry_id===e.id))continue;
    const project=data.projects.find(p=>forProject(p,e));
    const rate=rates.find(r=>r.user_id===e.user_id&&r.currency===project?.currency&&r.valid_from<=e.work_date);
    if(!rate)continue;
    const amount=Number((BigInt(cents(rate.hourly_cost))*BigInt(cents(e.hours))+50n)/100n)/100;
    costs.push({organization_id:org,entry_id:e.id,project_id:e.project_id,rate_id:rate.id,currency:rate.currency,amount});
  }
}

async function readRows(app,project,table){
  const rates=table==='project_hour_rates',org=project.organization_id;
  if(app.mode==='demo')return (app.data[table==='operating_expenses'?'expenses':table]||[])
    .filter(r=>r.organization_id===org&&(rates?r.currency===project.currency:forProject(project,r)));
  const key=table==='project_time_costs'?'entry_id':'id',rows=[];
  for(;;){
    if(!canRead(app)||org!==app.activeOrganization?.id)throw Error('access');
    let query=app.supabase.from(table).select('*').eq('organization_id',org).order(key).limit(250);
    query=rates?query.eq('currency',project.currency):query.eq('project_id',project.id);
    if(rows.length)query=query.gt(key,rows.at(-1)[key]);
    const {data,error}=await query;
    if(error)throw error;
    if(!data.length)return rows;
    rows.push(...data);
    if(data.length<250)return rows;
  }
}

export function mountCosts(root,app,project,entries,today){
  if(!canRead(app))return;
  const org=project.organization_id,user=app.currentUser.id,{esc,money,fmtDate}=app.format;
  const current=()=>root.isConnected&&org===app.activeOrganization?.id&&user===app.currentUser?.id&&canRead(app);
  const name=id=>app.data.profiles.find(p=>p.id===id)?.full_name||'Integrante anterior';
  const currency=project.currency;
  const amount=n=>n===null?'Pendiente':esc(money(n/100,currency));
  root.innerHTML=`<details class="execution-editor"><summary>Costos y margen · ${esc(currency)}</summary>
    <div data-cost-panel></div></details>`;
  const details=root.querySelector('details'),body=root.querySelector('[data-cost-panel]');
  details.ontoggle=()=>{if(details.open&&!body.childElementCount)render()};
  async function render(notice=''){
    body.innerHTML='<p aria-live="polite">Consultando costos…</p>';
    let rates,costs,expenses;
    try{
      [rates,costs,expenses]=await Promise.all(['project_hour_rates','project_time_costs','operating_expenses']
        .map(table=>readRows(app,project,table)));
    }catch{
      if(current()){
        body.innerHTML='<p>No se pudieron consultar los costos.</p><button type="button" class="mini-btn">Volver a consultar</button>';
        body.querySelector('button').onclick=()=>render();
      }
      return;
    }
    if(!current())return;
    const {budget,margin,labor,spending,other,missing}=projectSummary(project,entries,costs,expenses);
    const members=app.data.organizationMemberships.filter(m=>m.active&&(!m.organization_id||m.organization_id===org));
    rates.sort((a,b)=>b.valid_from.localeCompare(a.valid_from));
    body.innerHTML=`<p>Presupuesto menos gastos vigentes y horas aprobadas. Los importes corresponden a ${esc(currency)}.</p>
      <dl class="project-cost-grid">${[['Presupuesto',budget],['Horas con tarifa',labor],['Gastos',spending],['Margen estimado',margin]]
        .map(([k,v])=>`<div><dt>${k}</dt><dd>${amount(v)}</dd></div>`).join('')}</dl>
      ${budget===null?'<p>Falta indicar el presupuesto del proyecto.</p>':''}
      ${other?`<p>Hay ${other} costos en otra moneda. El margen queda pendiente de conciliación.</p>`:''}
      ${missing.length?`<p>Partes sin tarifa · ${missing.length}</p><ul>${missing.map(e=>
        `<li>${esc(name(e.user_id))} · ${esc(fmtDate(e.work_date+'T12:00:00'))} · ${esc(e.hours)} h</li>`).join('')}</ul>`:''}
      <details><summary>Tarifas de la empresa (${rates.length})</summary>
        <p>La fecha de trabajo determina el costo. Una tarifa nueva se aplica a todos los proyectos de la empresa en esta moneda. Los partes ya valorizados conservan su importe.</p>
        ${rates.length?`<ul>${rates.map(r=>`<li>${esc(name(r.user_id))} · ${esc(fmtDate(r.valid_from+'T12:00:00'))} · ${amount(cents(r.hourly_cost))}/h</li>`).join('')}</ul>`:''}
        ${app.hasPermission('billing.write')?`<form data-rate class="form-grid">
          <label>Integrante<select name="user_id" required>${members.map(m=>`<option value="${esc(m.user_id)}">${esc(name(m.user_id))}</option>`).join('')}</select></label>
          <label>Vigente desde<input type="date" required name="valid_from" value="${esc(today())}"></label>
          <label>Costo por hora en ${esc(currency)}<input type="number" min="0.01" max="9999999999.99" step="0.01" required name="hourly_cost"></label>
          <button type="submit" class="btn primary">Guardar tarifa</button></form>`:''}
      </details><p aria-live="polite" data-feedback>${esc(notice)}</p>`;
    const form=body.querySelector('form');
    if(!form)return;
    form.onsubmit=async event=>{
      event.preventDefault();
      event.stopPropagation();
      if(!current()||!app.hasPermission('billing.write')||form.inert)return;
      const values=Object.fromEntries(new FormData(form)),feedback=body.querySelector('[data-feedback]');
      const row={organization_id:org,currency,...values};
      if(!members.some(m=>m.user_id===row.user_id)||!(Number(row.hourly_cost)>0))return;
      if(rates.some(r=>r.user_id===row.user_id&&r.valid_from===row.valid_from)){
        feedback.textContent='Ya existe una tarifa para esa persona, fecha y moneda.';return;
      }
      if(!confirm('¿Guardar '+money(Number(row.hourly_cost),currency)+'/h para '+name(row.user_id)+' desde '+row.valid_from+' en toda la empresa? Esta tarifa permanecerá en el historial.'))return;
      form.inert=true;
      try{
        if(app.mode==='demo'){
          const stored=app.data.project_hour_rates??=[],costs=app.data.project_time_costs??=[],before=costs.length;
          stored.push({...row,id:crypto.randomUUID()});
          try{priceDemo(app.data,org);app.saveDemo()}
          catch(error){stored.pop();costs.length=before;throw error}
        }else{
          const {error}=await app.supabase.from('project_hour_rates').insert(row);
          if(error)throw error;
        }
        if(current())await render('Tarifa registrada para la empresa.');
      }catch{if(current())feedback.textContent='No se pudo guardar. Revisá los permisos y la fecha de vigencia.'}
      finally{form.inert=false}
    };
  }
}

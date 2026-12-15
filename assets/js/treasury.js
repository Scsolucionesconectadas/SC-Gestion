import {openRecord} from './record-dialog.js?v=20261214zc';
// All calculations stay in cents and within one currency.
const cents=row=>Math.round(Number(row.amount)*100);
const total=rows=>rows.reduce((sum,row)=>sum+cents(row),0);
const fieldDate=value=>value.split('-').reverse().join('/');
const dayFormat=org=>new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'});

export function cashProjection(today,receivables,pending){
  const bands=['Vencido','Hoy y próximos 29 días','Días 30 a 59','Días 60 a 89','Sin fecha'].map(label=>({label,incoming:0,outgoing:0}));
  const start=Date.parse(today);
  function add(date,key,amount){
    const days=(Date.parse(date)-start)/86400000;
    if(days>=90)return;
    const band=!Number.isFinite(days)?4:days<0?0:1+Math.floor(days/30);
    bands[band][key]+=Math.round(amount*100);
  }
  for(const row of receivables)if(row.balance>0)add(row.due_date,'incoming',row.balance);
  for(const row of pending)add(row.due_on,'outgoing',row.amount);
  return bands;
}

export function renderTreasury(app,canWrite,balances){
  const panel=document.getElementById('treasury');
  const org=app.activeOrganization,store=app.data,{esc,money}=app.format;
  if(!org){panel.replaceChildren();return}
  if(store.cashUnavailable){panel.innerHTML='<p role="alert">Tesorería sin datos completos. Actualizá la página.</p>';return}
  const fmt=dayFormat(org),today=fmt.format(new Date());
  const old=panel.querySelector('form');
  const prev=old?.dataset.org===org.id?Object.fromEntries(new FormData(old)):{};
  const projects=app.hasPermission('projects.view')?store.projects:[];
  // A credit after payment is a claim against the supplier, not cash received.
  const expenses=(store.expenses||[]).map(row=>{
    if(!Number(row.credited_amount))return row;
    const claim=(row.credit_notes||[]).reduce((sum,n)=>sum+(n.after_payment?cents(n):0),0);
    const balance=cents(row)-Math.round(row.credited_amount*100)+claim;
    return {...row,amount:balance/100,claim:claim/100,credited:!row.paid_on&&balance===0};
  });
  const byInvoice=new Map(store.invoices.map(i=>[i.id,i.project_id]));
  panel.innerHTML=`<div class="cash-head"><div><h2>Tesorería</h2><p>Movimientos internos según la fecha de cobro o pago.</p></div>
    ${canWrite?'<button type="button" class="btn btn-primary" data-expense>+ Nuevo gasto</button>':''}</div>
    <form class="cash-filters" data-org="${esc(org.id)}">
      <label>Mes<input type="month" name="month" required></label>
      <label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>
      <label>Proyecto<select name="project"><option value="">Todos los proyectos</option>
        ${projects.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
    </form>
    <div class="sc-metrics" aria-live="polite"></div>
    <details class="cash-plan"><summary>Proyección de caja a 90 días</summary>
      <p>Desde hoy, según vencimientos y saldos pendientes del proyecto y la moneda elegidos. Los importes son estimados. Los vencidos y los saldos sin fecha se muestran aparte.</p>
      <div data-projection aria-live="polite"></div>
    </details>
    <div class="cash-head"><h3>Gastos por proveedor</h3>
      <input type="search" placeholder="Filtrar proveedor" aria-label="Filtrar proveedor"></div>
    <div class="cash-tabs" role="group" aria-label="Filtrar gastos">
      <button type="button" data-state="all" aria-pressed="true">Todos</button>
      <button type="button" data-state="pending" aria-pressed="false">Pendientes</button>
      <button type="button" data-state="late" aria-pressed="false">Vencidos</button>
      <button type="button" data-state="paid" aria-pressed="false">Pagados</button>
      <select aria-label="Agrupar gastos"><option value="">Sin agrupar</option><option value="supplier">Por proveedor</option><option value="project">Por proyecto</option></select>
    </div>
    <div class="cash-list"></div>`;
  const find=selector=>panel.querySelector(selector);
  const form=find('form'),f=form.elements,search=find('[type=search]'),list=find('.cash-list');
  f.month.value=prev.month||today.slice(0,7);
  f.currency.value=prev.currency||org.default_currency||'ARS';
  if(projects.some(p=>p.id===prev.project))f.project.value=prev.project;
  form.onsubmit=e=>e.preventDefault();
  const group=find('.cash-tabs select');
  const dateOf=row=>row.paid_on||row.due_on;
  const projectName=row=>projects.find(p=>p.id===row.project_id)?.name||'Sin proyecto visible';
  const groupName=row=>group.value==='project'?projectName(row):group.value==='supplier'?row.supplier:'';
  function draw(){
    const currency=f.currency.value,month=f.month.value,project=f.project.value;
    const matches=(row,id)=>row.currency===currency&&(!project||project===id);
    const selected=expenses.filter(row=>matches(row,row.project_id));
    const paid=selected.filter(row=>row.paid_on?.startsWith(month)&&!row.voided);
    const received=store.payments.filter(row=>matches(row,byInvoice.get(row.invoice_id))&&fmt.format(new Date(row.paid_at)).startsWith(month));
    const numbers=find('.sc-metrics');
    if(!month){numbers.textContent='Seleccioná un mes.';list.replaceChildren();return}
    numbers.innerHTML=[['Cobros',total(received)],['Gastos pagados',total(paid)],['Flujo neto',total(received)-total(paid)]]
      .map(([title,amount])=>`<div>${title}<b>${esc(money(amount/100,currency))}</b></div>`).join('');
    const pending=selected.filter(row=>!row.paid_on&&!row.voided&&!row.credited);
    const projection=cashProjection(today,balances.filter(i=>matches(i,i.project_id)),pending);
    const net=projection.slice(1,4).reduce((sum,b)=>sum+b.incoming-b.outgoing,0);
    const price=amount=>esc(money(amount/100,currency));
    find('[data-projection]').innerHTML=`<h4>Neto previsto en 90 días · ${price(net)}</h4>`+
      projection.filter((b,i)=>i!==4||b.incoming||b.outgoing).map(b=>`<article>
        <b>${b.label}</b><span>A cobrar <b>${price(b.incoming)}</b></span><span>A pagar <b>${price(b.outgoing)}</b></span>
        <span>Neto <b>${price(b.incoming-b.outgoing)}</b></span></article>`).join('');
    const overdue=pending.filter(row=>row.due_on<today);
    const upcoming=pending.filter(row=>row.due_on>=today&&Date.parse(row.due_on)-Date.parse(today)<=7*86400000);
    const supplier=search.value.trim().toLowerCase();
    const state=find('[data-state][aria-pressed=true]').dataset.state;
    const matchState=row=>state==='all'||(state==='paid'?Boolean(row.paid_on):
      !row.paid_on&&!row.voided&&!row.credited&&(state==='pending'||row.due_on<today));
    const visible=selected.filter(row=>matchState(row)&&row.supplier.toLowerCase().includes(supplier)&&
      ((!row.paid_on&&!row.voided)||(row.paid_on||row.due_on).startsWith(month)))
      .sort((a,b)=>groupName(a).localeCompare(groupName(b),'es')||
        Number(!!(a.paid_on||a.voided))-Number(!!(b.paid_on||b.voided))||dateOf(a).localeCompare(dateOf(b)));
    const counts=new Map();
    for(const row of visible)counts.set(groupName(row),(counts.get(groupName(row))||0)+1);
    list.innerHTML=`<p>Todos los pendientes · ${esc(money(total(pending)/100,currency))} · Vencidos ${overdue.length} · Próximos 7 días ${upcoming.length}</p>
      <small>Se incluyen pendientes de cualquier mes, pagos del mes elegido y anulaciones con vencimiento en ese mes.</small>
      ${visible.map((row,i)=>`${group.value&&(!i||groupName(row)!==groupName(visible[i-1]))?
        `<h4>${esc(groupName(row))} · ${counts.get(groupName(row))}</h4>`:''}<article>
        <div><b>${esc(row.supplier)}</b><p>${esc(row.description)}</p>
          <button type="button" class="mini-btn" data-expense-log="${esc(row.id)}">Respaldo del gasto</button>
          <small>${esc(projectName(row))} · Vence ${esc(fieldDate(row.due_on))}</small></div>
        <div><b>${esc(money(row.amount,currency))}</b>
        <p>${row.credited?'Acreditado':row.voided?'Anulado':row.paid_on?'Pagado el '+esc(fieldDate(row.paid_on)):row.due_on<today?'Vencido':'Pendiente'}</p>
        ${row.credit_notes?.length?`<small>Notas de crédito · ${esc(money(row.credited_amount,currency))}</small>`:''}
        ${row.claim?`<p>A favor con el proveedor · ${esc(money(row.claim,currency))}</p>`:''}</div>
        ${canWrite&&!row.voided&&!row.paid_on&&!row.credited?`<div class="sc-actions" data-row="${esc(row.id)}">
          ${row.credit_notes?.length?'':'<button type="button" class="btn btn-secondary" data-void>Anular</button>'}
          <button type="button" class="btn btn-secondary" data-paid>Registrar pago de gasto</button></div>`:''}
      </article>`).join('')||'<p>Sin gastos para esta selección.</p>'}`;
  }
  form.onchange=search.oninput=group.onchange=draw;
  for(const button of panel.querySelectorAll('[data-state]'))button.onclick=()=>{
    for(const btn of panel.querySelectorAll('[data-state]'))btn.setAttribute('aria-pressed',String(button===btn));
    draw();
  };
  draw();
  if(!canWrite)return;
  const editor=document.getElementById('expenseEditor');
  function open(row){
    const id=row?.id||crypto.randomUUID();
    const suppliers=[...new Set(expenses.map(e=>e.supplier))];
    editor.innerHTML=`<form class="staff-form"><span class="eyebrow">TESORERÍA · ${esc(f.currency.value)}</span>
      <h2 id="expenseTitle">${row?'Registrar pago de gasto':'Nuevo gasto'}</h2>
      ${row?`<p>${esc(row.supplier)} · ${esc(money(row.amount,row.currency))}</p>`:`
      <label>Proveedor<input list="knownSuppliers" required maxlength="120" name="supplier"></label>
      <datalist id="knownSuppliers">${suppliers.map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist>
      <label>Concepto<input name="description" maxlength="240" required></label>
      <label>Importe en ${esc(f.currency.value)}<input type="number" name="amount" min="0.01" max="999999999999.99" step="0.01" required></label>
      <label>Proyecto<select name="project_id"><option value="">Sin proyecto</option>
        ${projects.map(p=>`<option value="${esc(p.id)}" ${p.id===f.project.value?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label>Vencimiento<input type="date" name="due_on" value="${today}" required></label>`}
      <label>Fecha de pago${row?'':' (vacía si está pendiente)'}<input type="date" name="paid_on" max="${today}" ${row?'required value="'+today+'"':''}></label>
      <small>Registro interno. No se transfiere dinero.</small>
      <div role="alert"></div><div class="sc-actions"><button class="btn btn-secondary" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit">Guardar movimiento</button></div></form>`;
    editor.querySelector('button').onclick=()=>editor.close();
    editor.querySelector('form').onsubmit=event=>{
      event.preventDefault();
      const values=Object.fromEntries(new FormData(event.target));
      if(!row){
        values.supplier=values.supplier.trim();values.description=values.description.trim();
        if(!values.supplier||!values.description){editor.querySelector('[role=alert]').textContent='Completá proveedor y concepto.';return}
        values.currency=f.currency.value;values.project_id||=null;values.paid_on||=null;
      }
      save(row,values,id,editor);
    };
    editor.showModal();
  }
  async function save(row,patch,id,container){
    if(container.inert||app.activeOrganization?.id!==org.id||!app.currentUser||!app.hasPermission('billing.write'))return;
    const actor=app.currentUser.id;
    container.inert=true;
    try{
      const insert={...patch,id,organization_id:org.id};
      if(app.mode==='demo'){
        if(row)Object.assign(store.expenses.find(e=>e.id===row.id),patch);
        else (store.expenses??=[]).push(insert);
        app.saveDemo();
      }else{
        const table=app.supabase.from('operating_expenses');
        const query=row?table.update(patch).eq('organization_id',org.id).eq('id',id).eq('credited_amount',row.credited_amount||0).eq('voided',false).is('paid_on',null):table.insert(insert);
        const result=await query.select('id').maybeSingle();
        if(result.error||!result.data)throw Error('stale');
        if(app.currentUser?.id===actor&&app.activeOrganization?.id===org.id)await app.reload();
      }
      if(container===editor)editor.close();
      app.notify('Movimiento registrado.');
    }catch{
      const message='No se confirmó el movimiento. Actualizá la vista antes de reintentarlo.';
      if(container===editor)editor.querySelector('[role=alert]').textContent=message;
      else app.notify(message);
    }finally{container.inert=false}
  }
  find('[data-expense]').onclick=()=>open(null);
  list.onclick=event=>{
    const button=event.target.closest('button');
    if(button?.dataset.expenseLog){
      const expense=expenses.find(e=>e.id===button.dataset.expenseLog);
      if(expense)openRecord(app,button,'expense',expense,expense.supplier+' · '+expense.description);
      return;
    }
    const row=expenses.find(e=>e.id===button?.closest('[data-row]')?.dataset.row);
    if(!button||!row||row.voided||row.paid_on)return;
    if(button.hasAttribute('data-paid'))open(row);
    else if(button.hasAttribute('data-void')&&confirm('¿Anular el gasto pendiente de '+row.supplier+'?'))save(row,{voided:true},row,list);
  };
}

import {openRecord} from './record-dialog.js';
import {allowed} from './industries.js';
import {purchaseBackup,purchaseData,savePurchase,purchaseError,ordered,dayOf,addDays,lineTotal,bidTotal,bidPrices,unbilled,matchPrices} from './purchase-data.js?v=20261214q';
export {purchaseBackup};
const root=()=>document.getElementById('purchasesView');
let revision=0;
export function clearPurchases(){
  revision++;
  root().querySelector('dialog')?.close();
  root().replaceChildren();
  root().onclick=null;
}

const stages={requested:'Sin ofertas',quoted:'Para aprobar',approved:'Por recibir',partial:'Entrega parcial',received:'Recibida',cancelled:'Cancelada'};
const button=(action,label,main=false)=>`<button type="button" class="btn ${main?'btn-primary':'btn-secondary'}" data-po-action="${action}">${label}</button>`;
const cancel=button('close','Cancelar');
const num=(name,label,value=1,max=1000000,min=1,step=1)=>`<label>${label}<input name="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${value}" required></label>`;
const date=(name,label,value)=>`<label>${label}<input name="${name}" type="date" value="${value}" required></label>`;
const form=(action,html,submit)=>`<form data-op="${action}"><div class="po-grid">${html}</div>
  <div class="po-tools">${cancel}<button type="submit" class="btn btn-primary">${submit}</button></div></form>`;

export async function renderPurchases(app,options={}){
  const node=root(),org=app.activeOrganization,user=app.currentUser?.id;
  clearPurchases();
  if(!org||!user||!app.hasPermission('purchases.view'))return;
  const token=revision;
  const live=()=>revision===token&&app.activeView==='purchases'&&app.activeOrganization?.id===org.id&&
    app.currentUser?.id===user&&app.hasPermission('purchases.view');
  const {esc,money,fmtDate}=app.format,can=app.hasPermission,today=dayOf(org);
  const write=can('purchases.write'),approve=can('purchases.approve'),owner=app.currentMembership?.role==='owner';
  const finance=can('billing.view')&&!app.data.cashUnavailable;
  node.innerHTML='<p role="status">Consultando compras…</p>';
  let store;
  try{store=await purchaseData(app,org.id)}
  catch{
    if(live()){
      node.innerHTML='<p role="alert">No se pudieron cargar las compras.</p>'+button('reload','Reintentar');
      node.querySelector('button').onclick=()=>renderPurchases(app);
    }
    return;
  }
  if(!live())return;
  const {orders,vendors,bids,receipts,items,limits}=store;
  const expenses=finance?app.data.expenses||[]:[];
  const byId=list=>new Map(list.map(r=>[r.id,r]));
  const suppliers=byId(vendors),quotes=byId(bids),products=byId(items),orderMap=byId(orders);
  const grouped=new Map();
  for(const b of bids){
    if(!grouped.has(b.order_id))grouped.set(b.order_id,[]);
    grouped.get(b.order_id).push(b);
  }
  const offers=po=>grouped.get(po.id)||[];
  const stage=po=>po.status==='requested'&&offers(po).length?'quoted':po.status;
  const pending=po=>['approved','partial'].includes(po.status);
  const fmt=(value,currency)=>esc(money(value,currency));
  const option=(value,text)=>`<option value="${esc(value)}">${esc(text)}</option>`;
  const subject=item=>[item.name,item.sku,item.lot&&'Lote '+item.lot,item.depot||'Principal'].filter(Boolean).join(' · ');
  const total=po=>bidTotal(po,quotes.get(po.quote_id));
  const summary=po=>po.number?ordered(po):'Solicitud';
  const orderedRows=orders.filter(row=>row.number&&row.status!=='cancelled');
  const filterValues=Object.entries(stages).map(([key,text])=>option(key,text)).join('');
  const metrics=[['Solicitudes',orders.filter(p=>p.status==='requested').length],['Para aprobar',orders.filter(p=>stage(p)==='quoted').length],
    ['Entregas pendientes',orders.filter(pending).length],['Proveedores activos',vendors.filter(v=>v.active).length]];
  node.innerHTML=`<div class="purchase-area">
    <section class="panel po-head"><div class="po-line">
      <div><h2>Compras y proveedores</h2><p>Compará precios y conciliá cada artículo con su entrega y factura.</p></div>
      <div class="po-tools">${write?button('supplier','Nuevo proveedor')+button('request','Nueva solicitud',true):''}</div></div>
      <div class="po-stats">${metrics.map(([label,n])=>`<div><span>${label}</span><strong>${n}</strong></div>`).join('')}</div>
    </section>
    <section class="panel"><div class="po-line">
      <div class="po-tools" role="group" aria-label="Secciones de compras">
        <button type="button" data-tab="orders">Órdenes</button><button type="button" data-tab="vendors">Proveedores</button>
        <button type="button" data-tab="prices">Historial de precios</button><button type="button" data-tab="report">Análisis</button>
      </div>
      <div class="po-tools">${owner?button('limits','Límites de aprobación'):''}${button('reload','Actualizar')}</div></div>
      <div class="po-search"><label>Buscar<input type="search" placeholder="Artículo, orden o proveedor"></label>
      <label data-filter>Estado<select><option value="">Todos</option>${filterValues}</select></label></div>
      <p role="status" data-count></p><div class="po-list"></div><div class="po-tools" data-pager></div>
    </section>
    <dialog aria-labelledby="po-title"></dialog></div>`;
  const find=s=>node.querySelector(s),dlg=find('dialog'),list=find('.po-list'),search=find('[type=search]'),filter=find('[data-filter] select');
  let tab=options.tab||'orders',page=options.page||0;
  search.value=options.search||'';filter.value=options.state||'';
  orders.sort((a,b)=>b.created_at.localeCompare(a.created_at));
  vendors.sort((a,b)=>a.name.localeCompare(b.name,'es'));
  function orderCard(po){
    const state=stage(po),supplier=po.supplier_snapshot?.name;
    const expected=po.number?addDays(po.approved_on,quotes.get(po.quote_id).lead_days):po.required_on;
    const late=pending(po)&&expected<today;
    return `<article class="po-row"><div><span class="po-label">${summary(po)} · ${po.quantity} u.</span>
      <h3>${esc(po.subject)}${po.lines.length>1?' + '+(po.lines.length-1)+' más':''}</h3><p>${supplier?esc(supplier):offers(po).length+(offers(po).length===1?' oferta':' ofertas')} · ${po.number?'Entrega':'Se necesita'} ${esc(fmtDate(expected))}</p></div>
      <div><span class="po-badge ${state}">${stages[state]}</span>${late?'<b class="po-alert">Entrega atrasada</b>':''}
      ${po.number?`<p>${fmt(total(po),po.currency)} · ${po.received}/${po.quantity} recibidas</p>`:''}</div>
      <button class="btn btn-secondary" type="button" data-order="${po.id}">Ver detalle →</button></article>`;
  }
  function supplierCard(v){
    const count=orderedRows.filter(row=>quotes.get(row.quote_id).supplier_id===v.id).length;
    return `<article class="po-row"><div><h3>${esc(v.name)}</h3>
      <p>${esc([v.contact,v.email,v.phone,v.tax_id].filter(Boolean).join(' · ')||'Sin contacto')}</p></div>
      <div><b>${v.active?'Activo':'Archivado'} · ${count} órdenes</b><p>Pago a ${v.terms_days} días</p></div>
      ${write?`<button type="button" class="btn btn-secondary" data-vendor="${v.id}">Editar proveedor</button>`:''}</article>`;
  }
  function report(){
    const totals=new Map();
    for(const po of orderedRows){
      const bid=quotes.get(po.quote_id),key=bid.supplier_id+po.currency;
      if(!totals.has(key))totals.set(key,{name:suppliers.get(bid.supplier_id).name,currency:po.currency,count:0,full:0,sum:0,received:0});
      const row=totals.get(key);
      row.count++;row.full+=Number(po.status==='received');
      row.sum+=Math.round(total(po)*100);
      row.received+=Math.round(bidTotal(po,bid,'received')*100);
    }
    return [...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||b.sum-a.sum);
  }
  function priceHistory(){
    const seen=new Map(),history=[];
    const sorted=bids.slice().sort((a,b)=>a.created_at.localeCompare(b.created_at));
    for(const bid of sorted){
      const po=orderMap.get(bid.order_id);
      if(!po||po.status==='cancelled')continue;
      const supplier=suppliers.get(bid.supplier_id)?.name;
      const prices=bidPrices(bid);
      po.lines.forEach((line,i)=>{
        const key=[bid.supplier_id,po.currency,line.item_id||line.subject.trim().toLowerCase()].join('/');
        const price=Number(prices[i]),last=seen.get(key);
        const change=last==null?'Primera oferta':price===last?'Sin variación':
          (price>last?'+':'')+((price/last-1)*100).toLocaleString('es-AR',{maximumFractionDigits:2})+' %';
        history.push({subject:line.subject,supplier,price,change,po,accepted:po.quote_id===bid.id,date:bid.created_at});
        seen.set(key,price);
      });
    }
    return history.reverse();
  }
  function priceCard(r){
    return `<article class="po-row"><div><h3>${esc(r.subject)}</h3>
      <p>${esc(r.supplier)} · ${esc(app.format.fmtDateTime(r.date))}</p></div>
      <div><b>${r.po.currency} ${fmt(r.price,r.po.currency)} / u.</b><p>${r.change} · ${r.accepted?'Elegida':'Cotizada'}</p></div>
      <button class="btn btn-secondary" type="button" data-order="${r.po.id}">Ver ${summary(r.po)}</button></article>`;
  }
  function draw(){
    node.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.tab)));
    find('[data-filter]').hidden=tab!=='orders';
    const q=search.value.trim().toLowerCase();
    const match=s=>s.toLowerCase().includes(q);
    const rows=tab==='orders'?orders.filter(po=>(!filter.value||stage(po)===filter.value)&&match([...po.lines.map(l=>l.subject),summary(po),po.supplier_snapshot?.name,
      ...offers(po).map(b=>suppliers.get(b.supplier_id)?.name)].join(' '))):tab==='vendors'?
      vendors.filter(v=>match([v.name,v.contact,v.tax_id,v.email].join(' '))):tab==='prices'?
      priceHistory().filter(r=>match([r.subject,r.supplier,summary(r.po),r.po.currency].join(' '))):report().filter(r=>match(r.name));
    const pages=Math.max(1,Math.ceil(rows.length/12));
    page=Math.max(0,Math.min(pages-1,page));
    find('[data-count]').textContent=tab==='prices'?'Variación respecto de la oferta anterior del mismo proveedor, artículo y moneda.':tab==='report'?'Importes aprobados por proveedor y moneda, sin órdenes canceladas.':(rows.length===1?'1 registro':rows.length+' registros');
    list.innerHTML=rows.slice(page*12,page*12+12).map(tab==='orders'?orderCard:tab==='vendors'?supplierCard:tab==='prices'?priceCard:
      r=>`<article class="po-row"><div><h3>${esc(r.name)}</h3><p>${r.full} de ${r.count} órdenes completas</p></div>
      <div><b>${r.currency} · ${fmt(r.sum/100,r.currency)}</b><p>Recibido · ${fmt(r.received/100,r.currency)}</p></div></article>`).join('')||
      `<p class="po-empty">${q||filter.value&&tab==='orders'?'Sin coincidencias. Probá con otro filtro.':tab==='report'?'Todavía no hay órdenes aprobadas.':
        tab==='prices'?'Todavía no hay precios para comparar.':tab==='vendors'?'No hay proveedores registrados.':write?'Creá una solicitud para comparar ofertas y registrar la primera compra.':'Todavía no hay solicitudes.'}</p>`;
    find('[data-pager]').innerHTML=pages>1?`${page?button('prev','Anterior'):''} Página ${page+1} de ${pages} ${page+1<pages?button('next','Siguiente'):''}`:'';
  }
  search.oninput=filter.onchange=()=>{page=0;draw()};
  draw();
  let current=null;
  function open(title,html,row=null){
    current=row;
    dlg.innerHTML=`<div class="po-line"><h2 id="po-title" tabindex="-1">${esc(title)}</h2>
      <button type="button" data-po-action="close" aria-label="Cerrar" class="icon-btn">×</button></div>
      ${html}<p role="alert"></p>`;
    if(!dlg.open)dlg.showModal();
    (dlg.querySelector('input:not([type=hidden]),select')||dlg.querySelector('#po-title')).focus({preventScroll:true});
    dlg.scrollTop=0;
  }
  const input=(name,label,max,value='',required=false,type='text')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" maxlength="${max}" ${required?'required':''}></label>`;
  function supplier(v){
    open(v?'Editar proveedor':'Nuevo proveedor',form('vendor',
      input('name','Nombre comercial',120,v?.name,true)+input('tax_id','Identificación fiscal',40,v?.tax_id)+
      input('contact','Persona de contacto',100,v?.contact)+input('phone','Teléfono',50,v?.phone,false,'tel')+
      input('email','Correo',200,v?.email,false,'email')+num('terms_days','Días para pagar',v?.terms_days??30,365,0)+
      (v?`<label>Estado<select name="active">${option('yes','Activo')}${option('no','Archivado')}</select></label>`:''),'Guardar proveedor'),v);
    if(v)dlg.querySelector('[name=active]').value=v.active?'yes':'no';
  }
  function request(item){
    open('Nueva solicitud',form('request',
      date('required_on','Se necesita el',addDays(today,app.data.industry?.purchase_days??0))+
      `<label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>`+
      (can('projects.view')?`<label class="po-wide">Proyecto<select name="project_id"><option value="">Sin proyecto</option>${app.data.projects.map(p=>option(p.id,p.name)).join('')}</select></label>`:'')+
      '<div class="po-wide" data-request-lines></div><div class="po-wide po-line">'+button('add-line','＋ Agregar artículo o servicio')+
      '<small data-line-count></small></div>','Crear solicitud'));
    dlg.querySelector('[name=currency]').value=org.default_currency||'ARS';
    addLine(item);
  }
  function refreshLines(){
    const rows=dlg.querySelectorAll('[data-request-line]');
    rows.forEach((row,i)=>{
      row.querySelector('legend').textContent='Concepto '+(i+1);
      row.querySelector('button').hidden=rows.length===1;
    });
    dlg.querySelector('[data-line-count]').textContent=rows.length+' de 40 conceptos';
    dlg.querySelector('[data-po-action=add-line]').disabled=rows.length>=40;
  }
  function addLine(id){
    const root=dlg.querySelector('[data-request-lines]');
    if(root.children.length>=40)return;
    const row=document.createElement('fieldset');
    row.dataset.requestLine='';
    row.innerHTML=`<legend></legend><div class="po-line-grid">
      ${items.length?`<label class="po-wide">Destino<select name="item_id"><option value="">Servicio o gasto sin stock</option>
        ${items.map(i=>option(i.id,subject(i))).join('')}</select></label>`:'<small class="po-wide">Servicio sin stock. Para recibir mercadería, cargá primero el producto en Inventario.</small>'}
      ${input('subject','Concepto',120,'',true)}${num('quantity','Cantidad')}${button('remove-line','Quitar')}</div>`;
    root.append(row);
    const select=row.querySelector('select');
    if(select){
      select.onchange=()=>{
        const selected=products.get(select.value);
        row.querySelector('[name=subject]').value=selected?subject(selected).slice(0,120):'';
        row.querySelector('[name=quantity]').value=selected?Math.max(1,selected.minimum-selected.units):1;
      };
      if(id){select.value=id;select.onchange()}
    }
    refreshLines();
    if(root.children.length>1)(select||row.querySelector('input')).focus();
  }

  function priceEditor(po){
    const available=vendors.filter(v=>v.active&&!offers(po).some(b=>b.supplier_id===v.id));
    if(!available.length)return '<p>Necesitás un proveedor activo que todavía no haya cotizado esta solicitud.</p>'+button('supplier','Nuevo proveedor');
    return form('quote',`<label class="po-wide">Proveedor<select name="supplier_id">${available.map(v=>option(v.id,v.name)).join('')}</select></label>
      <strong class="po-wide">Precios unitarios finales en ${po.currency}</strong>`+
      po.lines.map(l=>num('unit_price',esc(l.subject)+' · '+l.quantity+' u.','',999999999999.99,0.01,0.01)).join('')+
      num('lead_days','Entrega en días',1,730,0)+num('terms_days','Días para pagar',available[0].terms_days,365,0)+
      '<output class="po-wide" aria-live="polite"></output>','Agregar oferta');
  }
  function quantitiesEditor(po,action,available,bid){
    const billing=action==='bill',returning=action==='return'||action==='credit';
    return po.lines.map((l,i)=>{
      const max=available[i];
      if(!max)return '';
      const line=esc(l.subject);
      return `<div class="po-wide po-entry" data-index="${i}"><div><strong>${line}</strong>
        <small>${max} u. ${action==='credit'?'facturadas':billing||returning?'sin facturar':'pendientes'} · ${fmt(bidPrices(bid)[i],po.currency)} / u.</small></div>
        ${num('quantity',billing?'A facturar':returning?'A devolver':'Recibidas',returning?0:max,max,0)}
        ${billing?num('unit_price','Precio facturado',bidPrices(bid)[i],999999999999.99,0.01,0.01):''}
        <small class="po-wide po-alert" data-mismatch hidden></small></div>`;
    }).join('')+input('reference',billing?'Número de comprobante':action==='credit'?'Número de nota de crédito':returning?'Referencia de devolución':'Remito o referencia',60,'',true)+
      (billing?date('due_on','Vencimiento',addDays(today,bid.terms_days)):returning?input('reason','Motivo',200,'',true):'')+
      '<output class="po-wide" aria-live="polite"></output>';
  }
  function lineFields(editor,po){
    if(editor.dataset.op==='quote')return {unit_prices:[...editor.querySelectorAll('[name=unit_price]')].map(f=>Number(f.value))};
    const quantities=po.lines.map(()=>0),unit_prices=[...bidPrices(quotes.get(po.quote_id))];
    for(const field of editor.querySelectorAll('[data-index]')){
      const i=Number(field.dataset.index);
      quantities[i]=Number(field.querySelector('[name=quantity]').value);
      if(editor.dataset.op==='bill')unit_prices[i]=Number(field.querySelector('[name=unit_price]').value);
    }
    return {quantities,unit_prices};
  }
  function bindTotals(po,bid){
    for(const output of dlg.querySelectorAll('output')){
      const editor=output.form;
      editor.oninput=()=>{
        const {quantities,unit_prices}=lineFields(editor,po);
        const amounts=quantities||po.lines.map(l=>l.quantity);
        const sum=amounts.reduce((n,q,i)=>n+q*Math.round(100*unit_prices[i]),0);
        let message='Total · '+po.currency+' '+money(sum/100,po.currency);
        if(editor.dataset.op==='bill'){
          const agreed=bidPrices(bid);
          for(const entry of editor.querySelectorAll('[data-index]')){
            const i=Number(entry.dataset.index),warning=entry.querySelector('[data-mismatch]');
            warning.hidden=!quantities[i]||unit_prices[i]===Number(agreed[i]);
            warning.textContent='Diferencia por unidad · '+money(unit_prices[i]-agreed[i],po.currency);
          }
          const ok=matchPrices(quantities,unit_prices,agreed);
          message+=ok?' · Precios acordados':' · Revisá las diferencias antes de guardar';
          editor.querySelector('[type=submit]').disabled=!ok;
        }
        output.textContent=message;
      };
      editor.oninput();
    }
  }
  function showOrder(po){
    const bid=quotes.get(po.quote_id),lines=[...offers(po)].sort((a,b)=>bidTotal(po,a)-bidTotal(po,b));
    const available=lines.filter(b=>suppliers.get(b.supplier_id)?.active);
    const cap=limits?.[po.currency.toLowerCase()];
    const valid=po.status!=='cancelled';
    const showMoney=finance&&valid&&bid;
    const remaining=unbilled(po,expenses);
    const incoming=po.lines.map(l=>l.quantity-l.received);
    const returns=po.lines.map((l,i)=>l.item_id?remaining[i]:0);
    const canReceive=can('purchases.receive')&&(!po.lines.some(l=>l.item_id)||allowed(app,'stock','write'));
    const canReturn=canReceive&&can('purchases.return')&&returns.some(q=>q>0);
    const minimum=app.data.industry?.purchase_offers??1;
    const enough=available.length>=minimum;
    const canBill=can('billing.write')&&(!po.project_id||can('projects.view'));
    const blocks=lines.map(b=>{
      const selected=po.quote_id===b.id, v=suppliers.get(b.supplier_id);
      const cost=bidTotal(po,b);
      const over=!owner&&cap!=null&&cost>cap;
      return `<article class="po-bid"><div><strong>${esc(selected?po.supplier_snapshot.name:v.name)}</strong>
        <p>Entrega en ${b.lead_days} días · Pago a ${b.terms_days} días</p>
        <div class="po-costs">${po.lines.map((l,i)=>`<div><span>${esc(l.subject)} · ${l.quantity} × ${fmt(bidPrices(b)[i],po.currency)}</span><b>${fmt(lineTotal(bidPrices(b)[i],l.quantity),po.currency)}</b></div>`).join('')}</div>
        <b>${po.currency} ${fmt(cost,po.currency)}</b> ${selected?'<span class="po-badge received">Elegida</span>':!v.active?'Archivado':
        po.status==='requested'&&available.length>1&&cost===bidTotal(po,available[0])?'<span class="po-badge">Menor precio</span>':''}</div>
        ${approve&&enough&&v.active&&po.status==='requested'?(over?'<small>Requiere propietario</small>':`<button type="button" class="btn btn-primary" data-approve="${b.id}">Aprobar oferta</button>`):''}</article>`;
    }).join('');
    const deliveries=receipts.filter(r=>r.order_id===po.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));
    const bills=expenses.filter(e=>e.purchase_id===po.id);
    const invoiceDetail=e=>{
      const quantities=e.purchase_quantities||[e.purchase_units];
      const available=po.lines.map((l,i)=>l.item_id?quantities[i]:0);
      const notes=(e.credit_notes||[]).map(n=>`<p>NC ${esc(n.reference)} · ${fmt(n.amount,po.currency)} · ${esc(itemBreakdown(n.quantities))} · ${esc(n.reason)}</p>`).join('');
      const state=e.voided?'Anulado':e.paid_on?'Pagado':Number(e.amount)===Number(e.credited_amount)?'Acreditado':'Pendiente de pago';
      const show=!e.voided&&canReceive&&canBill&&can('purchases.return')&&available.some(q=>q>0);
      return `<div class="po-event"><b>${esc(e.supplier_reference)} · ${fmt(e.amount,po.currency)} · ${state}</b>
        <p>${esc(itemBreakdown(quantities))}</p>${notes}
        ${notes?`<p>Neto de la compra · ${fmt(e.amount-e.credited_amount,po.currency)}</p>`:''}
        ${show?`<details class="po-return"><summary>Devolver con nota de crédito</summary>
          <p>Registro interno. Descuenta unidades del depósito y ${e.paid_on?'deja el crédito a favor sin modificar el pago.':'reduce el saldo pendiente.'}</p>
          ${form('credit',`<input type="hidden" name="expense_id" value="${esc(e.id)}">`+quantitiesEditor(po,'credit',available,bid),'Registrar nota de crédito')}</details>`:''}</div>`;
    };
    const itemBreakdown=(qty)=>po.lines.map((l,i)=>qty[i]?l.subject+' × '+qty[i]:null).filter(Boolean).join(' · ');
    open(summary(po)+' · '+po.subject,`
      <div class="po-detail"><span class="po-badge ${stage(po)}">${stages[stage(po)]}</span>
        <b>${po.received} de ${po.quantity} recibidas</b>
        ${button('log','Remitos y notas')}
        <p>${po.lines.length} ${po.lines.length===1?'concepto':'conceptos'} · Se necesita el ${esc(fmtDate(po.required_on))}</p>
        ${bid&&valid?`<progress aria-label="Recepción" value="${po.received}" max="${po.quantity}"></progress>${button('pdf','Descargar orden en PDF')}`:''}
      </div><div class="po-tracking">${po.lines.map((l,i)=>`<article>
        <div><strong>${esc(l.subject)}</strong><small>${l.item_id?esc(products.has(l.item_id)?subject(products.get(l.item_id)):'Inventario'):'Sin stock'}</small></div>
        <div><small>Pedido</small><b>${l.quantity}</b></div><div><small>Recibido</small><b>${l.received}</b></div>
        ${showMoney?`<div><small>Facturado</small><b>${l.received-remaining[i]}</b></div><div><small>Por facturar</small><b>${remaining[i]}</b></div>`:''}
        </article>`).join('')}</div>
      <h3>Ofertas de proveedores</h3>
      ${po.status==='requested'&&!enough?`<p>Se necesitan ${minimum} ofertas de proveedores activos para aprobar. Hay ${available.length}.</p>`:''}${blocks||'<p>Todavía no hay cotizaciones.</p>'}
      ${po.status==='requested'&&write?priceEditor(po):''}
      ${deliveries.length?'<h3>Recepciones y devoluciones</h3>'+deliveries.map(r=>`<div class="po-event">
        <b>${r.is_return?'Devolución':'Remito'} · ${esc(r.reference)}</b><small>${esc(app.format.fmtDateTime(r.created_at))}</small>
        <p>${esc(itemBreakdown(r.quantities||[r.quantity]))}</p>${r.reason?`<p>${esc(r.reason)}</p>`:''}</div>`).join(''):''}
      ${pending(po)?(canReceive?'<h3>Registrar recepción</h3>'+form('receive',quantitiesEditor(po,'receive',incoming,bid),'Confirmar recepción'):
        '<p>La recepción requiere permiso de Compras y, para mercadería, escritura en Inventario.</p>'):''}
      ${canReturn?`<details class="po-return"><summary>Devolver al proveedor</summary><p>Indicá las unidades sin facturar que salen del depósito. Quedarán pendientes de reposición.</p>
        ${form('return',quantitiesEditor(po,'return',returns,bid),'Confirmar devolución')}</details>`:''}
      ${showMoney&&bills.length?`<h3>Comprobantes del proveedor</h3>
        ${bills.map(invoiceDetail).join('')}${button('cash','Ver en Tesorería')}`:''}
      ${showMoney&&remaining.some(q=>q>0)&&canBill?`<h3>Conciliar factura</h3>
        <p>Verificá las cantidades recibidas y cargá el precio unitario de la factura. Dejá en cero los artículos que no incluye.</p>
        ${form('bill',quantitiesEditor(po,'bill',remaining,bid)+'<small class="po-wide">Al confirmar se creará un único gasto pendiente en Tesorería.</small>','Registrar comprobante')}`:''}
      ${approve&&['requested','approved'].includes(po.status)?button('cancel-order','Cancelar compra'):''}`,po);
    const quoteForm=dlg.querySelector('[data-op=quote]');
    if(quoteForm)quoteForm.elements.supplier_id.onchange=()=>{quoteForm.elements.terms_days.value=suppliers.get(quoteForm.elements.supplier_id.value).terms_days};
    bindTotals(po,bid);
  }
  const snapshot=()=>({tab,search:search.value,state:filter.value,page});
  const alert=text=>{const el=dlg.querySelector('[role=alert]');el.textContent=text;el.scrollIntoView({block:'nearest'})};
  async function save(action,fields){
    if(dlg.inert||!live())return;
    const row=current,back=snapshot();
    dlg.inert=true;
    try{
      await savePurchase(app,store,action,fields,row);
      if(!live())return;
      if(action==='bill'||action==='credit')await app.reload();
      if(!live())return;
      app.notify(({bill:'Comprobante registrado en Tesorería.',vendor:'Proveedor guardado.',request:'Solicitud creada.',limit:'Límites guardados.',receive:'Recepción registrada.',return:'Devolución registrada. Stock actualizado.',approve:'Orden aprobada.',quote:'Oferta registrada.'})[action]||'Compra actualizada.');
      if(action==='vendor')return renderPurchases(app,{tab:'vendors'});
      if(action==='request')return renderPurchases(app);
      await renderPurchases(app,{...back,order:action==='cancel'||action==='limit'?null:row?.id});
    }catch(error){if(live())alert(purchaseError(error))}
    finally{dlg.inert=false}
  }
  dlg.oncancel=e=>{if(dlg.inert)e.preventDefault()};
  dlg.onsubmit=event=>{
    event.preventDefault();
    const action=event.target.dataset.op,fields=Object.fromEntries(new FormData(event.target));
    for(const k in fields)fields[k]=fields[k].trim();
    if(['subject','name'].some(k=>k in fields&&fields[k].length<2)||('reference' in fields&&!fields.reference))return alert('Completá el concepto, nombre o referencia.');
    for(const k of ['quantity','terms_days','lead_days','unit_price','ars','usd'])if(k in fields)fields[k]=fields[k]===''?null:Number(fields[k]);
    if('active'in fields)fields.active=fields.active==='yes';
    if(action==='request'){
      const lines=[...dlg.querySelectorAll('[data-request-line]')].map(r=>({
        subject:r.querySelector('[name=subject]').value.trim(),item_id:r.querySelector('select')?.value||null,
        quantity:Number(r.querySelector('[name=quantity]').value)
      }));
      const selected=lines.map(l=>l.item_id).filter(Boolean);
      if(lines.some(l=>l.subject.length<2))return alert('Completá cada concepto con al menos dos caracteres.');
      if(new Set(selected).size!==selected.length)return alert('Ya agregaste ese producto, lote y depósito. Sumá las cantidades en una línea.');
      if(lines.reduce((n,l)=>n+l.quantity,0)>1000000)return alert('La orden admite hasta un millón de unidades.');
      return save(action,{lines,currency:fields.currency,project_id:fields.project_id||null,required_on:fields.required_on});
    }
    if(['quote','receive','return','bill','credit'].includes(action)){
      const returning=action==='return'||action==='credit';
      if(action==='credit')fields.paid_on=expenses.find(x=>x.id===fields.expense_id)?.paid_on||null;
      delete fields.quantity;delete fields.unit_price;
      Object.assign(fields,lineFields(event.target,current));
      if(action==='quote'&&bidTotal(current,fields)>=1e12)return alert('El importe total supera el máximo permitido.');
      if(action!=='quote'){
        const quantity=fields.quantities.reduce((n,q)=>n+q,0);
        if(!quantity)return alert('Indicá una cantidad positiva en al menos una línea.');
        if(returning&&fields.reason.length<3)return alert('Ingresá el motivo de devolución.');
        if(action==='bill'&&!matchPrices(fields.quantities,fields.unit_prices,bidPrices(quotes.get(current.quote_id))))return alert('Hay diferencias de precio.');
        if(action!=='bill'){
          delete fields.unit_prices;
          if(!confirm(returning?'¿Devolver '+quantity+' unidades y descontarlas del stock?':'¿Confirmar la recepción de '+quantity+' unidades?'))return;
        }
      }
    }
    save(action,fields);
  };
  node.onclick=async event=>{
    const b=event.target.closest('button');
    if(!b||!live()||dlg.inert)return;
    const {poAction:action,order,vendor,tab:section,approve:choice}=b.dataset;
    if(section){tab=section;page=0;search.value='';filter.value='';return draw()}
    if(action==='log'&&current)return openRecord(app,b,'purchases',current,current.subject);
    if(order)return showOrder(orderMap.get(order));
    if(vendor)return supplier(suppliers.get(vendor));
    if(choice){
      const bid=quotes.get(choice);
      if(confirm('¿Aprobar la orden para '+suppliers.get(bid.supplier_id).name+' por '+current.currency+' '+money(bidTotal(current,bid),current.currency)+'?'))
        save('approve',{quote_id:choice});
      return;
    }
    if(action==='prev'||action==='next'){page+=action==='prev'?-1:1;draw();find('[data-count]').scrollIntoView({block:'nearest'})}
    if(action==='reload'){
      b.disabled=true;
      try{await app.reload();if(live())await renderPurchases(app,snapshot())}
      catch{if(live())app.notify('No se pudo actualizar Compras. Reintentá en unos segundos.')}
      finally{b.disabled=false}
    }
    if(action==='close')dlg.close();
    if(action==='supplier')supplier();
    if(action==='request')request();
    if(action==='add-line')addLine();
    if(action==='remove-line'){
      b.closest('[data-request-line]').remove();refreshLines();
      dlg.querySelector('[data-po-action=add-line]').focus();
    }
    if(action==='cancel-order'&&confirm('¿Cancelar esta compra? No se podrá reabrir.'))save('cancel',{});
    if(action==='cash'){
      const row=current;
      app.setView('billing');
      const supplier=document.querySelector('#treasury [type=search]');
      if(supplier){
        document.querySelector('#treasury [name=currency]').value=row.currency;
        document.querySelector('#treasury [name=project]').value='';
        document.querySelector('#treasury [data-state=all]').click();
        supplier.value=row.supplier_snapshot.name;
        supplier.dispatchEvent(new Event('input'));
        supplier.focus();
      }
    }
    if(action==='pdf'){
      const row=current;
      try{
        b.disabled=true;
        const {downloadOrder}=await import('./purchase-pdf.js?v=20261214x');
        if(live())await downloadOrder(org,row,quotes.get(row.quote_id),live);
      }catch{if(live())alert('No se pudo generar el documento. Volvé a intentarlo.')}
      finally{b.disabled=false}
    }
    if(action==='limits'&&owner){
      const field=key=>`<label>Tope en ${key.toUpperCase()}<input type="number" step="0.01" min="0" max="999999999999.99" name="${key}" value="${esc(limits?.[key]??'')}" placeholder="Sin límite"></label>`;
      open('Límites de aprobación',form('limit','<p class="po-wide">Por encima del tope, solo puede aprobar el propietario. Un campo vacío permite cualquier monto a quienes tengan permiso de aprobación. Cero reserva toda aprobación al propietario.</p>'+field('ars')+field('usd'),'Guardar límites'),limits);
    }
  };
  if(options.order&&orderMap.has(options.order))showOrder(orderMap.get(options.order));
  if(options.item&&write&&products.has(options.item))request(options.item);
  if(options.limits&&owner)find('[data-po-action=limits]')?.click();
}

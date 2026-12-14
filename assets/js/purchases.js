import {allowed} from './industries.js';
import {purchaseBackup,purchaseData,savePurchase,purchaseError,ordered,dayOf,addDays,lineTotal,openQty} from './purchase-data.js?v=20261214h';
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
  const total=po=>lineTotal(quotes.get(po.quote_id).unit_price,po.quantity);
  const summary=po=>po.number?ordered(po):'Solicitud';
  const orderedRows=orders.filter(row=>row.number&&row.status!=='cancelled');
  const filterValues=Object.entries(stages).map(([key,text])=>option(key,text)).join('');
  const metrics=[['Solicitudes',orders.filter(p=>p.status==='requested').length],['Para aprobar',orders.filter(p=>stage(p)==='quoted').length],
    ['Entregas pendientes',orders.filter(pending).length],['Proveedores activos',vendors.filter(v=>v.active).length]];
  node.innerHTML=`<div class="purchase-area">
    <section class="panel po-head"><div class="po-line">
      <div><h2>Compras y proveedores</h2><p>Compará ofertas y controlá entregas y pagos.</p></div>
      <div class="po-tools">${write?button('supplier','Nuevo proveedor')+button('request','Nueva solicitud',true):''}</div></div>
      <div class="po-stats">${metrics.map(([label,n])=>`<div><span>${label}</span><strong>${n}</strong></div>`).join('')}</div>
    </section>
    <section class="panel"><div class="po-line">
      <div class="po-tools" role="group" aria-label="Secciones de compras">
        <button type="button" data-tab="orders">Órdenes</button><button type="button" data-tab="vendors">Proveedores</button>
        <button type="button" data-tab="report">Análisis</button>
      </div>
      <div class="po-tools">${owner?button('limits','Límites de aprobación'):''}${button('reload','Actualizar')}</div></div>
      <div class="po-search"><label>Buscar<input type="search" placeholder="Concepto, orden o proveedor"></label>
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
      <h3>${esc(po.subject)}</h3><p>${supplier?esc(supplier):offers(po).length+(offers(po).length===1?' oferta':' ofertas')} · ${po.number?'Entrega':'Se necesita'} ${esc(fmtDate(expected))}</p></div>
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
      row.received+=Math.round(bid.unit_price*100)*po.received;
    }
    return [...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||b.sum-a.sum);
  }
  function draw(){
    node.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.tab)));
    find('[data-filter]').hidden=tab!=='orders';
    const q=search.value.trim().toLowerCase();
    const match=s=>s.toLowerCase().includes(q);
    const rows=tab==='orders'?orders.filter(po=>(!filter.value||stage(po)===filter.value)&&match([po.subject,summary(po),po.supplier_snapshot?.name,
      ...offers(po).map(b=>suppliers.get(b.supplier_id)?.name)].join(' '))):tab==='vendors'?
      vendors.filter(v=>match([v.name,v.contact,v.tax_id,v.email].join(' '))):report().filter(r=>match(r.name));
    const pages=Math.max(1,Math.ceil(rows.length/12));
    page=Math.max(0,Math.min(pages-1,page));
    find('[data-count]').textContent=tab==='report'?'Importes aprobados por proveedor y moneda, sin órdenes canceladas.':(rows.length===1?'1 registro':rows.length+' registros');
    list.innerHTML=rows.slice(page*12,page*12+12).map(tab==='orders'?orderCard:tab==='vendors'?supplierCard:
      r=>`<article class="po-row"><div><h3>${esc(r.name)}</h3><p>${r.full} de ${r.count} órdenes completas</p></div>
      <div><b>${r.currency} · ${fmt(r.sum/100,r.currency)}</b><p>Recibido · ${fmt(r.received/100,r.currency)}</p></div></article>`).join('')||
      `<p class="po-empty">${q||filter.value&&tab==='orders'?'Sin coincidencias. Probá con otro filtro.':tab==='report'?'Todavía no hay órdenes aprobadas.':
        tab==='vendors'?'No hay proveedores registrados.':write?'Creá una solicitud para comparar ofertas y registrar la primera compra.':'Todavía no hay solicitudes.'}</p>`;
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
    const productsField=items.length?`<label class="po-wide">Destino<select name="item_id"><option value="">Servicio o gasto sin stock</option>
      ${items.map(i=>option(i.id,subject(i))).join('')}</select></label>`:'<p class="po-wide">Compra sin movimiento de stock. Para recibir mercadería, primero cargá el producto en Inventario.</p>';
    open('Nueva solicitud',form('request',productsField+input('subject','Concepto',120,'',true)+num('quantity','Cantidad')+
      date('required_on','Se necesita el',today)+`<label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>`+
      (can('projects.view')?`<label class="po-wide">Proyecto<select name="project_id"><option value="">Sin proyecto</option>${app.data.projects.map(p=>option(p.id,p.name)).join('')}</select></label>`:''),
      'Crear solicitud'));
    const f=dlg.querySelector('form').elements;
    f.currency.value=org.default_currency||'ARS';
    if(f.item_id){
      f.item_id.onchange=()=>{
        const selected=products.get(f.item_id.value);
        f.subject.value=selected?subject(selected).slice(0,120):'';
        f.quantity.value=selected?Math.max(1,selected.minimum-selected.units):1;
      };
      if(item){f.item_id.value=item;f.item_id.onchange()}
    }
  }
  function priceEditor(po){
    const available=vendors.filter(v=>v.active&&!offers(po).some(b=>b.supplier_id===v.id));
    if(!available.length)return '<p>Necesitás un proveedor activo que todavía no haya cotizado esta solicitud.</p>'+button('supplier','Nuevo proveedor');
    return form('quote',`<label>Proveedor<select name="supplier_id">${available.map(v=>option(v.id,v.name)).join('')}</select></label>`+
      num('unit_price','Precio unitario final en '+po.currency,'',Math.floor(99999999999999/po.quantity)/100,0.01,0.01)+
      num('lead_days','Entrega en días',1,730,0)+num('terms_days','Días para pagar',available[0].terms_days,365,0)+
      '<output class="po-wide" aria-live="polite"></output>','Agregar oferta');
  }
  function showOrder(po){
    const bid=quotes.get(po.quote_id),lines=[...offers(po)].sort((a,b)=>a.unit_price-b.unit_price);
    const available=lines.filter(b=>suppliers.get(b.supplier_id)?.active);
    const cap=limits?.[po.currency.toLowerCase()];
    const valid=po.status!=='cancelled';
    const showMoney=finance&&valid&&bid;
    const remaining=openQty(po,expenses);
    const product=products.get(po.item_id);
    const canReceive=can('purchases.receive')&&(!po.item_id||allowed(app,'stock','write'));
    const canBill=can('billing.write')&&(!po.project_id||can('projects.view'));
    const blocks=lines.map(b=>{
      const selected=po.quote_id===b.id, v=suppliers.get(b.supplier_id);
      const cost=lineTotal(b.unit_price,po.quantity);
      const over=!owner&&cap!=null&&cost>cap;
      return `<article class="po-bid"><div><strong>${esc(selected?po.supplier_snapshot.name:v.name)}</strong>
        <p>${fmt(b.unit_price,po.currency)} por unidad · Entrega en ${b.lead_days} días · Pago a ${b.terms_days} días</p>
        <b>${po.currency} ${fmt(cost,po.currency)}</b> ${selected?'<span class="po-badge received">Elegida</span>':!v.active?'Archivado':
        po.status==='requested'&&available.length>1&&b.unit_price===available[0].unit_price?'<span class="po-badge">Menor precio</span>':''}</div>
        ${approve&&v.active&&po.status==='requested'?(over?'<small>Requiere propietario</small>':`<button type="button" class="btn btn-primary" data-approve="${b.id}">Aprobar oferta</button>`):''}</article>`;
    }).join('');
    const deliveries=receipts.filter(r=>r.order_id===po.id).sort((a,b)=>b.created_at.localeCompare(a.created_at));
    const bills=expenses.filter(e=>e.purchase_id===po.id);
    open(summary(po)+' · '+po.subject,`
      <div class="po-detail"><span class="po-badge ${stage(po)}">${stages[stage(po)]}</span>
        <b>${po.received} de ${po.quantity} recibidas</b>
        <p>${po.item_id?esc(product?subject(product):'Producto de inventario'):'Sin stock'} · Se necesita el ${esc(fmtDate(po.required_on))}</p>
        ${bid&&valid?`<progress aria-label="Recepción" value="${po.received}" max="${po.quantity}"></progress>${button('pdf','Descargar orden en PDF')}`:''}
      </div><h3>Ofertas de proveedores</h3>${blocks||'<p>Todavía no hay cotizaciones.</p>'}
      ${po.status==='requested'&&write?priceEditor(po):''}
      ${deliveries.length?'<h3>Recepciones</h3>'+deliveries.map(r=>`<p>${esc(r.reference)} · ${r.quantity} u. · ${esc(app.format.fmtDateTime(r.created_at))}</p>`).join(''):''}
      ${pending(po)?(canReceive?'<h3>Registrar recepción</h3>'+form('receive',
        num('quantity','Unidades recibidas',po.quantity-po.received,po.quantity-po.received)+input('reference','Remito o referencia',60,'',true),'Confirmar recepción'):
        '<p>La recepción requiere permiso de Compras y, para mercadería, escritura en Inventario.</p>'):''}
      ${showMoney&&po.received?`<h3>Comprobantes del proveedor</h3>
        ${bills.map(e=>`<p>${esc(e.supplier_reference)} · ${fmt(e.amount,po.currency)} · ${e.voided?'Anulado':e.paid_on?'Pagado':'Pendiente de pago'}</p>`).join('')}
        ${bills.length?button('cash','Ver en Tesorería'):''}
        ${remaining>0&&canBill?form('bill',num('quantity','Unidades a facturar',remaining,remaining)+
          input('reference','Número de comprobante',60,'',true)+date('due_on','Vencimiento',addDays(today,bid.terms_days))+
          '<output aria-live="polite"></output><small class="po-wide">Se creará un gasto pendiente en Tesorería. No se envía dinero.</small>','Registrar comprobante'):''}`:''}
      ${approve&&['requested','approved'].includes(po.status)?button('cancel-order','Cancelar compra'):''}`,po);
    const quoteForm=dlg.querySelector('[data-op=quote]');
    if(quoteForm)quoteForm.elements.supplier_id.onchange=()=>{quoteForm.elements.terms_days.value=suppliers.get(quoteForm.elements.supplier_id.value).terms_days};
    for(const calc of dlg.querySelectorAll('output')){
      const fields=calc.form.elements;
      calc.form.oninput=()=>{
        const price=Number(fields.unit_price?.value??bid?.unit_price),quantity=Number(fields.quantity?.value??po.quantity);
        calc.textContent='Total · '+po.currency+' '+money(lineTotal(price,quantity),po.currency);
      };
      calc.form.oninput();
    }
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
      if(action==='bill')await app.reload();
      if(!live())return;
      app.notify(({bill:'Comprobante registrado en Tesorería.',vendor:'Proveedor guardado.',request:'Solicitud creada.',limit:'Límites guardados.',receive:'Recepción registrada.',approve:'Orden aprobada.',quote:'Oferta registrada.'})[action]||'Compra actualizada.');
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
    if(action==='request'){fields.project_id||=null;fields.item_id||=null}
    if(action==='receive'&&!confirm('¿Confirmar la recepción de '+fields.quantity+' unidades?'+(current.item_id?' Se sumarán al inventario.':'')))return;
    save(action,fields);
  };
  node.onclick=async event=>{
    const b=event.target.closest('button');
    if(!b||!live()||dlg.inert)return;
    const {poAction:action,order,vendor,tab:section,approve:choice}=b.dataset;
    if(section){tab=section;page=0;search.value='';filter.value='';return draw()}
    if(order)return showOrder(orderMap.get(order));
    if(vendor)return supplier(suppliers.get(vendor));
    if(choice){
      const bid=quotes.get(choice);
      if(confirm('¿Aprobar la orden para '+suppliers.get(bid.supplier_id).name+' por '+current.currency+' '+money(lineTotal(bid.unit_price,current.quantity),current.currency)+'?'))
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
        const {downloadOrder}=await import('./purchase-pdf.js');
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
}

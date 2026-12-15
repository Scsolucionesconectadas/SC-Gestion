import {serviceRules} from './service-rules.js?v=20261214zb';
import {openRecord} from './record-dialog.js';
import {readPos,savePos,canPos,methods,netPrice,expectedCash,cents,receiptCode,posError,limit,loadWineSamples,refundable,refundBreakdown} from './pos-data.js?v=20261214q';
import {depotOf,expiry} from './operation-data.js?v=20261214q';

const icon=name=>`<i data-lucide="${name}" aria-hidden="true"></i>`;
const button=(action,label,main=false,disabled=false)=>`<button type="button" class="btn btn-${main?'primary':'secondary'}" data-pos="${action}" ${disabled?'disabled':''}>${label}</button>`;
const moneyField=(name,label,value='',required=true)=>`<label>${label}<input name="${name}" type="number" inputmode="decimal" min="0" max="999999999999.99" step="0.01" placeholder="0,00" value="${value}" ${required?'required':''}></label>`;
const detail=row=>[row.sku,row.variant,row.lot&&'Lote '+row.lot,depotOf(row)].filter(Boolean).join(' · ');
const find=(list,id)=>list.find(row=>row.id===id);
const icons=()=>window.lucide?.createIcons();

async function thumbnail(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4194304)throw Error('bad_photo');
  const img=await createImageBitmap(file).catch(()=>{throw Error('bad_photo')});
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=160;canvas.height=128;
  const scale=Math.min(160/img.width,128/img.height);
  ctx.fillStyle='white';ctx.fillRect(0,0,160,128);
  ctx.drawImage(img,(160-img.width*scale)/2,(128-img.height*scale)/2,img.width*scale,img.height*scale);
  img.close();
  const url=canvas.toDataURL('image/jpeg',0.75);
  if(url.length>24576)throw Error('bad_photo');
  return url;
}

export async function renderPos(app,host,status,current,write){
  const org=app.activeOrganization,team=org.id,user=app.currentUser.id,cur=org.default_currency;
  const {esc,fmtDateTime}=app.format;
  const name=id=>esc(app.data.profiles.find(p=>p.id===id)?.full_name||'Usuario');
  const money=(amount,currency=cur)=>esc(currency+' '+(amount/100).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}));
  const manager=canPos(app,'manage'),manage=write&&manager;
  const trial=app.mode==='demo'&&team==='demo-wine'&&manage;
  const cart=new Map();
  let data,shift,prices,products,discount=0,busy=false,history=false;
  host.className='pos';
  const $=selector=>host.querySelector(selector);
  const dialog=document.createElement('dialog');
  dialog.className='pos-dialog';dialog.setAttribute('aria-labelledby','pos-title');
  const main=document.createElement('div');
  host.replaceChildren(main,dialog);
  const say=message=>{status.textContent=message};
  const focusError=message=>{
    const target=dialog.open?dialog.querySelector('[role=alert]'):status;
    target.textContent=message;target.tabIndex=-1;target.focus();
  };
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  function show(title,html,submit,action){
    dialog.innerHTML=`<div class="pos-line"><h3 id="pos-title">${title}</h3><button type="button" class="icon-btn" data-pos="cancel" aria-label="Cerrar">×</button></div>
      <form>${html}<p role="alert"></p><div class="ops-actions">${button('cancel','Volver')}
        ${submit?`<button type="submit" class="btn btn-primary">${submit}</button>`:''}</div></form>`;
    const form=dialog.querySelector('form');
    form.onsubmit=async e=>{
      e.preventDefault();
      if(busy||!action||!current())return;
      const fields=Object.fromEntries(new FormData(form));
      busy=true;form.inert=true;
      try{await action(fields)}
      catch(err){if(current())focusError(posError(err))}
      finally{busy=false;form.inert=false}
    };
    dialog.showModal();icons();
    dialog.querySelector('input:not([type=file])')?.focus();
    return form;
  }
  async function reload(message){
    const result=await readPos(app,team);
    if(!current())return;
    data=result;
    shift=data.sessions.find(s=>s.cashier===user&&!s.closed_at);
    prices=new Map(data.catalog.filter(p=>p.currency===cur).map(p=>[p.item_id,p]));
    products=data.items.slice().sort((a,b)=>a.name.localeCompare(b.name,'es'));
    paint();say(message);
  }
  async function record(action,payload,message){
    if(!current()||!write)return;
    const id=crypto.randomUUID();
    await savePos(app,team,action,shift,payload,id);
    if(!current())return;
    if(dialog.open)dialog.close();
    if(action!=='price'){cart.clear();discount=0;host.dataset.cart=''}
    if(action==='close')history=true;
    main.inert=true;
    try{await reload(message)}
    catch{if(current())focusError('Operación guardada. Actualizá la vista para consultar el resultado.');return}
    main.inert=false;
    if(!current())return;
    if(action==='sale'||action==='refund')receipt(find(data.tickets,id));
  }
  function paint(){
    const open=shift&&write;
    main.innerHTML=`<div class="pos-bar">
      <div class="pos-title">${icon('store')}<div><small>${shift?'TURNO ABIERTO':'PUNTO DE VENTA'} · ${esc(cur)}</small>
        <h3>${shift?esc(shift.register):'Caja cerrada'}</h3>${name(user)}${shift?' · '+esc(fmtDateTime(shift.opened_at)):''}</div></div>
      ${shift?`<div><small>Ventas netas</small><strong>${money(shift.cash+shift.card+shift.transfer,shift.currency)}</strong></div>
        <div><small>Efectivo esperado</small><strong>${money(expectedCash(shift),shift.currency)}</strong></div>`:''}
      <div class="ops-actions">${button('history',history?'Volver al mostrador':icon('history')+' Turnos y tickets')}
        ${!write?'Solo lectura':open?button('close','Cerrar caja',false,cart.size>0):button('open','Abrir caja',true)}</div>
      </div><div data-content></div>`;
    if(history)report();
    else{
      $('[data-content]').innerHTML=`<div class="pos-layout">
        <section><div class="pos-line"><h3>Catálogo</h3><small data-count></small></div>
        <button type="button" hidden data-pos="jump" class="btn btn-primary pos-jump"></button>
        <div class="pos-filters"><label>Buscar o escanear<input type="search" data-search placeholder="Nombre, código o lote" autocomplete="off"></label>
        <label>Depósito<select data-place><option value="">Todos</option>${[...new Set(products.map(depotOf))].map(d=>`<option>${esc(d)}</option>`).join('')}</select></label></div>
        <div class="pos-products"></div>
        ${trial&&!products.length?button('sample','Cargar productos de ejemplo'):''}</section>
        <section class="pos-basket"><div class="pos-line"><h3>Venta actual</h3>${icon('shopping-basket')}</div>
        <div data-basket></div></section></div>`;
      $('[data-search]').oninput=drawProducts;
      $('[data-place]').onchange=drawProducts;
      $('[data-search]').onkeydown=e=>{
        if(e.key!=='Enter')return;
        e.preventDefault();
        const matches=filtered().filter(i=>i.sku.toLowerCase()===e.target.value.trim().toLowerCase());
        if(matches.length!==1)return say('Elegí el producto, lote y depósito en el catálogo.');
        if(add(matches[0].id)){e.target.value='';drawProducts()}
      };
      drawProducts();basket();
    }
    icons();
  }
  function filtered(){
    const q=$('[data-search]').value.trim().toLowerCase(),place=$('[data-place]').value;
    return products.filter(i=>(!place||depotOf(i)===place)&&(i.name+' '+detail(i)).toLowerCase().includes(q));
  }
  const sellable=i=>shift&&write&&shift.currency===cur&&prices.has(i.id)&&i.units>0&&expiry(app,i)!=='expired';
  function drawProducts(){
    const list=filtered();
    $('[data-count]').textContent=list.length+' posiciones';
    $('.pos-products').innerHTML=list.slice(0,60).map(i=>{
      const rate=prices.get(i.id),expired=expiry(app,i)==='expired';
      const img=rate?.photo?.startsWith('data:image/jpeg;base64,')?`<img src="${esc(rate.photo)}" alt="" loading="lazy">`:icon('package');
      return `<article><button type="button" data-add="${esc(i.id)}" ${sellable(i)?'':'disabled'}>
        <span class="pos-photo">${img}<span>${expired?'Vencido':i.units+' u.'}</span></span>
        <strong>${esc(i.name)}</strong><small>${esc(detail(i))}</small>
        <b>${rate?money(rate.price):'Sin precio'} ${sellable(i)?'＋':''}</b></button>
        ${manage?`<button class="pos-rate" type="button" data-catalog="${esc(i.id)}">${rate?'Editar precio y foto':'Definir precio'}</button>`:''}</article>`;
    }).join('')||`<p class="ops-empty">${products.length?'No hay coincidencias.':'Cargá los productos y sus existencias en Inventario.'}</p>`;
    if(list.length>60)$('.pos-products').insertAdjacentHTML('beforeend','<p>Mostrando 60 resultados. Refiná la búsqueda.</p>');
    icons();
  }
  function editPrice(item){
    const rate=prices.get(item.id);
    show('Precio y foto',`<strong>${esc(item.name)}</strong><small>${esc(detail(item))}</small>
      ${moneyField('price','Precio unitario en '+esc(cur),rate?rate.price/100:'')}
      <label>Foto opcional<input name="image" type="file" accept="image/jpeg,image/webp,image/png"></label>
      <small>JPG, PNG o WebP de hasta 4 MB. Se guarda una miniatura.</small>
      ${rate?.photo?'<label><input type="checkbox" name="remove"> Quitar foto actual</label>':''}`,
      'Guardar precio',async f=>{
        const price=cents(f.price);
        if(!price||price>999999999999)return focusError('Ingresá un precio positivo de hasta 9.999.999.999,99.');
        const photo=f.image?.size?await thumbnail(f.image):f.remove?null:rate?.photo||null;
        await record('price',{item_id:item.id,price,currency:cur,photo},'Catálogo actualizado.');
      });
  }
  function add(id,by=1){
    const item=find(products,id),units=(cart.get(id)||0)+by;
    if(!item||!sellable(item))return say('Revisá el turno, la disponibilidad y el precio del producto.');
    if(units>Math.min(item.units,1000000))return say('No hay suficientes unidades disponibles.');
    if(!cart.has(id)&&cart.size>=50)return say('El máximo es de 50 productos por ticket.');
    if(units<=0)cart.delete(id);else cart.set(id,units);
    if(!cart.size)discount=0;
    basket();say(units>0?item.name+' · '+units+' u.':'Producto quitado.');
    return true;
  }
  function lines(){
    return [...cart].map(([item_id,units])=>({item_id,units,price:prices.get(item_id).price}));
  }
  const total=()=>lines().reduce((sum,l)=>sum+netPrice(l.price,discount)*l.units,0);
  function basket(){
    host.dataset.cart=cart.size?'filled':'';
    const jump=$('[data-pos=jump]');
    jump.hidden=!cart.size;
    jump.textContent='Ver venta · '+money(total());
    const close=$('[data-pos=close]');
    if(close)close.disabled=cart.size>0;
    const enabled=shift&&shift.currency===cur&&write;
    $('[data-basket]').innerHTML=`<div class="pos-lines">${lines().map(l=>{
      const item=find(products,l.item_id);
      return `<div><strong>${esc(item.name)}</strong><small>${esc(detail(item))}</small>
        <div class="pos-line"><div class="pos-stepper">
        <button type="button" aria-label="Restar ${esc(item.name)}" data-less="${item.id}">−</button>${l.units}
        <button type="button" aria-label="Sumar ${esc(item.name)}" data-add="${item.id}">+</button></div>
        <b>${money(l.units*netPrice(l.price,discount))}</b></div></div>`;
    }).join('')||`<p class="ops-empty">${!write?'Solo lectura':!shift?'Abrí la caja para comenzar.':!enabled?'Cambió la moneda. Cerrá el turno.':'Seleccioná un producto para agregarlo.'}</p>`}</div>
      ${cart.size?`<div class="pos-line">${canPos(app,'discount')?button('discount','Descuento · '+discount+' %'):''}${button('clear','Vaciar')}</div>`:''}
      <div class="pos-line pos-total"><span>Total</span><strong>${money(total())}</strong></div>
      ${button('pay',icon('wallet')+' Cobrar',true,!enabled||!cart.size)}
      <small>Registro interno. Los pagos se realizan por fuera de SC Gestión.</small>`;
    icons();
  }

  function payments(){
    const due=total();
    if(!Number.isSafeInteger(due)||due>limit||lines().some(l=>netPrice(l.price,discount)<1))
      return focusError('Revisá el importe o reducí el descuento. El mínimo es un centavo por unidad.');
    const form=show('Cobrar '+money(due),`<small>Confirmá los pagos recibidos antes de registrar la venta.</small>
      <div class="ops-actions">${Object.entries(methods).map(([k,label])=>button('all-'+k,'Todo en '+label.toLowerCase())).join('')}</div>
      ${Object.entries(methods).map(([k,label])=>moneyField(k,label,k==='cash'?due/100:'',false)).join('')}
      <strong data-balance aria-live="polite"></strong>`,'Confirmar cobro',async fields=>{
        const tender=Object.fromEntries(Object.keys(methods).map(k=>[k,cents(fields[k]||'0')]));
        if(tender.cash+tender.card+tender.transfer!==due)return focusError('Los pagos deben sumar el total de la venta.');
        await record('sale',{...tender,lines:lines(),discount},'Venta registrada. Stock actualizado.');
      });
    form.oninput=()=>{
      const pending=due-Object.keys(methods).reduce((sum,k)=>sum+cents(form.elements[k].value||'0'),0);
      $('[data-balance]').textContent=!Number.isFinite(pending)?'Revisá los importes.':
        pending===0?'Pago completo':(pending<0?'Excedente de ':'Faltan ')+money(Math.abs(pending));
    };
    form.querySelectorAll('[data-pos^="all-"]').forEach(btn=>btn.onclick=()=>{
      for(const k of Object.keys(methods))form.elements[k].value='all-'+k===btn.dataset.pos?due/100:'';
      form.oninput();
    });
    form.oninput();
  }
  function breakdown(row){
    return Object.entries(methods).map(([key,label])=>`<div class="pos-line"><span>${label}</span><b>${money(row[key],row.currency)}</b></div>`).join('');
  }
  function closeShift(){
    const expected=expectedCash(shift);
    const form=show('Cierre de caja',`<strong>${esc(shift.register)} · ${name(user)}</strong>
      <div>Fondo inicial · ${money(shift.opening,shift.currency)}${breakdown(shift)}</div>
      <strong>Efectivo esperado · ${money(expected,shift.currency)}</strong>
      ${moneyField('counted','Efectivo contado')}<b data-difference aria-live="polite"></b>
      <label>Observaciones<input name="note" maxlength="240" placeholder="Obligatorias si hay diferencia"></label>`,
      'Confirmar cierre',async f=>{
        const counted=cents(f.counted);
        if(!Number.isFinite(counted))return focusError('Revisá el efectivo contado.');
        if(counted!==expected&&f.note.trim().length<3)return focusError('Explicá la diferencia con al menos tres caracteres.');
        await record('close',{counted,note:f.note.trim()},'Caja cerrada. El arqueo quedó registrado.');
      });
    form.oninput=()=>{
      const diff=cents(form.elements.counted.value)-expected;
      $('[data-difference]').textContent=!Number.isFinite(diff)?'':!diff?'Caja cuadrada':(diff>0?'Sobrante · ':'Faltante · ')+money(Math.abs(diff),shift.currency);
    };
  }
  function report(){
    $('[data-content]').innerHTML=`<section><div class="pos-line"><h3>Turnos y tickets</h3>
      <label>Filtrar por vendedor<select data-seller><option value="">Todos los visibles</option>
      ${[...new Set(data.sessions.map(s=>s.cashier))].map(id=>`<option value="${id}">${name(id)}</option>`).join('')}</select></label></div>
      <div class="pos-history"></div></section>`;
    const byShift=new Map();
    for(const t of data.tickets){
      if(!byShift.has(t.session_id))byShift.set(t.session_id,[]);
      byShift.get(t.session_id).push(t);
    }
    const seller=$('[data-seller]');
    seller.onchange=()=>{
      $('.pos-history').innerHTML=data.sessions.filter(s=>!seller.value||s.cashier===seller.value).map(s=>{
        const cash=expectedCash(s),net=s.cash+s.card+s.transfer;
        const receipts=byShift.get(s.id)||[];
        const matches=['cash','card','transfer'].every(k=>receipts.reduce((v,t)=>v+(t.refund_of?-1:1)*t[k],0)===s[k]);
        return `<details><summary>${esc(s.register)} · ${name(s.cashier)} · ${esc(fmtDateTime(s.opened_at))} · ${s.closed_at?'Cerrada':'Abierta'} · Neto ${money(net,s.currency)}</summary>
          <p>${matches?'Tickets y medios de cobro conciliados':'Revisá los importes de los tickets'} · ${receipts.filter(t=>t.refund_of).length} devoluciones</p>
          <div class="pos-summary"><div>Fondo inicial · ${money(s.opening,s.currency)}${breakdown(s)}</div>
          <div>Efectivo esperado · ${money(cash,s.currency)}${s.closed_at?`<p>Contado · ${money(s.counted,s.currency)}</p>
            <strong>Diferencia · ${money(s.counted-cash,s.currency)}</strong><p>${esc(s.note)} · ${esc(fmtDateTime(s.closed_at))}</p>`:''}</div></div>
          ${button('log-'+s.id,'Notas y arqueo')}
          ${receipts.map(t=>`<div class="pos-line">${button('ticket-'+t.id,receiptCode(t))}<small>${esc(fmtDateTime(t.created_at))}</small>
            <b>${money(t.refund_of?-t.total:t.total,t.currency)}</b></div>`).join('')||'<p>Sin operaciones.</p>'}</details>`;
      }).join('')||'<p>Sin turnos registrados.</p>';
    };
    seller.onchange();
  }
  function receipt(t){
    if(!t)return focusError('Actualizá el historial para consultar el ticket.');
    const balance=refundable(t);
    const canReturn=!t.refund_of&&balance.some(n=>n>0)&&shift&&shift.currency===t.currency&&write&&canPos(app,'refund');
    const session=find(data.sessions,t.session_id);
    const title=receiptCode(t);
    const low=t.lines.map(l=>find(data.items,l.item_id)).filter(i=>i&&i.units<=i.minimum);
    show(title,`<small>${esc(session.register)} · ${name(t.cashier)} · ${esc(fmtDateTime(t.created_at))}</small>
      ${t.refund_of?`<strong>Devolución de ${receiptCode({id:t.refund_of})} · ${esc(t.reason)}</strong>`:''}
      ${t.refunded_at?'<strong>Venta devuelta</strong>':!t.refund_of&&t.returned?.card!=null?'<strong>Devolución parcial · '+balance.reduce((a,b)=>a+b,0)+' unidades disponibles</strong>':''}
      <div>${t.lines.map(l=>`<div class="pos-line"><span>${l.units} × ${esc(l.name)}<small>${esc(detail(l))}</small></span><b>${money(l.units*l.price,t.currency)}</b></div>`).join('')}</div>
      ${t.discount?`<small>Descuento aplicado · ${t.discount} %</small>`:''}
      <div>${breakdown(t)}</div><strong>${t.refund_of?'Reintegro':'Total'} · ${money(t.total,t.currency)}</strong>
      ${low.length?`<section class="work-rule"><b>Reponer · Existencias actuales</b>${low.map(i=>
        `<small>${esc(i.name)} · ${esc(depotOf(i))} · ${i.units} u. disponibles · mínimo ${i.minimum} u.</small>`).join('')}</section>`:''}
      <small>Comprobante interno sin validez fiscal.</small>
      ${button('proof','Notas y archivos')}${button('pdf','Descargar ticket PDF',true)}${canReturn?button('refund','Devolver venta'):''}`);
    $('[data-pos=proof]').onclick=e=>openRecord(app,e.currentTarget,'receipt',t,title);
    $('[data-pos=pdf]').onclick=async e=>{
      const btn=e.currentTarget;btn.disabled=true;
      try{
        const {downloadTicket}=await import('./pos-pdf.js?v=20261214x');
        await downloadTicket(org,t,session,app.data.profiles.find(p=>p.id===t.cashier)?.full_name,current);
      }catch{if(current())focusError('No se pudo generar el PDF. Volvé a intentar desde el historial.')}
      finally{btn.disabled=false}
    };
    if(canReturn)$('[data-pos=refund]').onclick=()=>{
      const quantities=()=>balance.map((n,i)=>n?form.elements['qty'+i].valueAsNumber:0);
      const form=show('Devolver '+title,`<p>Elegí las cantidades. Solo esas unidades vuelven al depósito. Registrá el reintegro por separado en el medio de pago.</p>
        ${t.lines.map((l,i)=>balance[i]?`<label>${esc(l.name)} · hasta ${balance[i]} u. de ${money(l.price)}
        <input type="number" name="qty${i}" min="0" max="${balance[i]}" value="${balance[i]}" required></label>`:'').join('')}
        <output aria-live="polite"></output>
        <div class="ops-actions">${serviceRules(org).refunds.map(r=>`<button type="button" class="mini-btn" data-reason>${esc(r)}</button>`).join('')}</div>
        <label>Motivo<input name="note" required minlength="3" maxlength="240"></label>`,
        'Confirmar devolución',f=>record('refund',{ticket:t.id,note:f.note.trim(),quantities:quantities(),prior:t.returned||{}},'Devolución registrada. Stock repuesto.'));
      for(const option of form.querySelectorAll('[data-reason]'))option.onclick=()=>{
        form.elements.note.value=option.textContent;form.elements.note.focus();
      };
      form.oninput=()=>{
        const submit=form.querySelector('[type=submit]'),out=form.querySelector('output');
        try{
          const {ticket}=refundBreakdown(t,quantities());
          out.innerHTML=`<b>Reintegro · ${money(ticket.total)}</b>${breakdown(ticket)}`;
          submit.disabled=false;
        }catch{out.textContent='Revisá las cantidades a devolver.';submit.disabled=true}
      };
      form.oninput();
    };
  }
  host.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn||!current()||busy||btn.disabled)return;
    const {pos,add:plus,less,catalog}=btn.dataset;
    if(plus||less){
      add(plus||less,less?-1:1);
      if(!btn.isConnected)host.querySelector(less?`[data-less="${less}"]`:`.pos-stepper [data-add="${plus}"]`)?.focus({preventScroll:true});
      return;
    }
    if(catalog&&manage)return editPrice(find(products,catalog));
    if(pos?.startsWith('log-')){
      const s=find(data.sessions,pos.slice(4));
      if(s)openRecord(app,btn,'shift',s,s.register+' · '+fmtDateTime(s.opened_at));
      return;
    }
    if(pos==='cancel')dialog.close();
    if(pos==='jump')$('.pos-basket').scrollIntoView({block:'center'});
    if(pos==='sample'&&trial&&!products.length){
      btn.disabled=true;
      try{loadWineSamples(app);reload('Productos de prueba listos para vender.').catch(()=>focusError('Actualizá el catálogo.'))}
      catch(err){focusError(posError(err));btn.disabled=false}
    }
    if(pos==='history'){history=!history;paint()}
    if(pos?.startsWith('ticket-'))receipt(find(data.tickets,pos.slice(7)));
    if(pos==='open'&&write&&!shift)show('Abrir caja',`<label>Nombre de caja<input name="register" maxlength="50" value="${esc(app.data.industry.pos_register??'Mostrador')}" required></label>
      ${moneyField('opening','Fondo inicial en '+esc(cur),0)}<small>${name(user)} · Un turno abierto por caja y vendedor.</small>`,
      'Confirmar apertura',f=>record('open',{register:f.register.trim(),currency:cur,opening:cents(f.opening)},'Turno abierto.'));
    if(pos==='close'&&shift&&!cart.size)closeShift();
    if(pos==='clear'&&confirm('¿Vaciar la venta actual?')){cart.clear();discount=0;basket()}
    if(pos==='pay'&&cart.size)payments();
    if(pos==='discount'&&canPos(app,'discount'))show('Descuento de la venta',
      `<label>Porcentaje<input type="number" name="discount" value="${discount}" min="0" max="99" step="1" required></label>
      <small>Se aplica a cada unidad y se redondea al centavo.</small>`,'Aplicar descuento',f=>{
        discount=Number(f.discount);dialog.close();basket();
      });
  };
  await reload('');
}

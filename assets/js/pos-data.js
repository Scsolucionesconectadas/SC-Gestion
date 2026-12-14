import {allowed} from './industries.js';
import {rows,expiry,depotOf,operationError} from './operation-data.js?v=20261214q';

export const methods={cash:'Efectivo',card:'Tarjeta',transfer:'Transferencia'};
export const canPos=(app,code='use')=>allowed(app,'sales')&&app.hasPermission('pos.'+code)&&
  (app.mode!=='demo'||app.currentMembership.role==='owner'||app.currentMembership.permission_overrides?.['pos.'+code]===true);
export const netPrice=(price,discount)=>Math.floor((price*(100-discount)+50)/100);
export const receiptCode=t=>(t.refund_of?'DEV-':'PV-')+t.id.slice(0,13).toUpperCase();
export const expectedCash=s=>s.opening+s.cash;
export const limit=99999999999999;

export function loadWineSamples(app){
  const organization_id=app.activeOrganization.id;
  requireValue(app.mode==='demo'&&organization_id==='demo-wine'&&canPos(app,'manage')&&
    allowed(app,'stock','write')&&!app.data.stock_items?.some(i=>i.organization_id===organization_id));
  const base={organization_id,created_by:app.currentUser.id,created_at:new Date().toISOString()};
  const items=['Malbec Reserva','Cabernet Franc','Chardonnay','Torrontés','Pinot Noir','Espumante Brut']
    .map((name,i)=>({...base,id:crypto.randomUUID(),name,sku:'VIN-0'+(i+1),lot:'24',variant:'750 ml',depot:'Mostrador',
      minimum:2,units:8+i,expires_on:null}));
  const previous={};
  for(const [key,values] of Object.entries({
    stock_items:items,
    stock_movements:items.map(i=>({...base,id:crypto.randomUUID(),item_id:i.id,kind:'in',units:i.units})),
    pos_catalog:items.map((i,index)=>({organization_id,id:crypto.randomUUID(),item_id:i.id,
      currency:app.activeOrganization.default_currency,price:1250000+120000*index}))
  })){
    previous[key]=app.data[key];app.data[key]=[...(previous[key]||[]),...values];
  }
  try{app.saveDemo()}catch{Object.assign(app.data,previous);throw Error('demo_full')}
}
export function cents(value){
  const text=String(value).trim().replace(',','.');
  if(!/^\d{1,12}(\.\d{1,2})?$/.test(text))return NaN;
  const [whole,decimal='']=text.split('.');
  return Number(whole)*100+Number(decimal.padEnd(2,'0'));
}
export const refundable=t=>t.lines.map(l=>t.refunded_at?0:l.units-(t.returned?.[l.item_id]||0));
export function refundBreakdown(t,quantities){
  const remaining=refundable(t),returned={...t.returned};
  requireValue(quantities.length===remaining.length&&quantities.every((q,i)=>Number.isInteger(q)&&q>=0&&q<=remaining[i]),'invalid_return');
  const lines=[];
  let total=0;
  t.lines.forEach((line,i)=>{
    const units=quantities[i];
    if(!units)return;
    total+=line.price*units;
    lines.push({...line,units});
    returned[line.item_id]=line.units-remaining[i]+units;
  });
  requireValue(total>0,'invalid_return');
  const card=Math.min(total,t.card-(returned.card||0));
  const transfer=Math.min(total-card,t.transfer-(returned.transfer||0));
  const cash=total-card-transfer;
  requireValue(cash<=t.cash-(returned.cash||0),'invalid_return');
  for(const [k,n] of Object.entries({card,transfer,cash}))returned[k]=(returned[k]||0)+n;
  return {ticket:{lines,total,card,transfer,cash},returned,complete:quantities.every((n,i)=>n===remaining[i])};
}

export function posError(e){
  if(e.code==='23505')return 'La caja ya está en uso o el registro ya existe. Actualizá la vista.';
  return ({
    price_changed:'Cambió el precio. Actualizá la vista y revisá la venta.',
    shift_changed:'El turno cambió. Actualizá la vista antes de continuar.',
    currency_changed:'La moneda cambió. Cerrá el turno y volvé a abrir la caja.',
    invalid_return:'La venta ya fue devuelta o no admite devolución.',
    cash_short:'No hay efectivo suficiente para devolver el importe.',
    payment_mismatch:'La suma de los pagos debe coincidir con el total.',
    count_reason:'Explicá la diferencia de caja con al menos tres caracteres.',
    bad_photo:'Usá una foto JPG, PNG o WebP de hasta 4 MB.',
    demo_full:'No se pudo guardar en este navegador. Revisá el espacio disponible.'
  })[e.message]||operationError(e);
}

export async function readPos(app,org){
  if(!canPos(app))throw Error('stale');
  const [items,catalog,sessions,tickets]=await Promise.all(['stock_items','pos_catalog','pos_sessions','pos_tickets']
    .map(table=>rows(app,org,table)));
  const visible=row=>row.cashier===app.currentUser.id||canPos(app,'manage');
  return {items,catalog,sessions:sessions.filter(visible).sort((a,b)=>b.opened_at.localeCompare(a.opened_at)),
    tickets:tickets.filter(visible).sort((a,b)=>b.created_at.localeCompare(a.created_at))};
}

function requireValue(ok,message='invalid'){
  if(!ok)throw Error(message);
}
export async function savePos(app,org,action,shift,payload,id){
  requireValue(app.activeOrganization?.id===org&&canPos(app)&&allowed(app,'sales','write'));
  const revision=shift?.revision??null;
  if(app.mode!=='demo'){
    const {error}=await app.supabase.rpc('pos_step',{team:org,action,shift_id:shift?.id??null,
      event_id:id,expected:revision,payload});
    if(error)throw error;
    return;
  }
  // Stage all changes together so an invalid line or a browser quota error cannot post half a sale.
  const names=['stock_items','stock_movements','pos_catalog','pos_sessions','pos_tickets'];
  const before=Object.fromEntries(names.map(k=>[k,app.data[k]]));
  const next=Object.fromEntries(names.map(k=>[k,[...(before[k]||[])]]));
  applyDemo(app,next,org,action,shift,payload,id);
  Object.assign(app.data,next);
  try{app.saveDemo()}catch{Object.assign(app.data,before);throw Error('demo_full')}
}

function applyDemo(app,data,org,action,shift,p,id){
  const cashier=app.currentUser.id,now=new Date().toISOString(),currency=app.activeOrganization.default_currency;
  const base={organization_id:org,id,currency},here=row=>row.organization_id===org;
  const {stock_items:items,pos_sessions:sessions,pos_catalog:catalog,pos_tickets:tickets}=data;
  const itemIndex=target=>items.findIndex(i=>here(i)&&i.id===target);
  const priceIndex=target=>catalog.findIndex(i=>here(i)&&i.item_id===target&&i.currency===currency);
  if(action==='price'){
    requireValue(canPos(app,'manage')&&p.currency===currency&&itemIndex(p.item_id)>=0&&p.price>0&&p.price<=999999999999);
    const index=priceIndex(p.item_id);
    catalog[index<0?catalog.length:index]={...base,...p,id:catalog[index]?.id||id};
    return;
  }
  if(action==='open'){
    requireValue(p.currency===currency&&p.register&&p.opening>=0&&p.opening<=limit);
    if(sessions.some(s=>here(s)&&!s.closed_at&&(s.cashier===cashier||s.register.toLowerCase()===p.register.toLowerCase())))
      throw Object.assign(Error(),{code:'23505'});
    sessions.push({...base,...p,cashier,opened_at:now,revision:0,cash:0,card:0,transfer:0});
    return;
  }
  const index=sessions.findIndex(s=>here(s)&&s.id===shift.id&&!s.closed_at&&s.cashier===cashier);
  requireValue(index>=0&&sessions[index].revision===shift.revision,'shift_changed');
  const s=sessions[index]={...sessions[index],revision:shift.revision+1};
  if(action==='close'){
    requireValue(p.counted>=0&&p.counted<=limit&&(p.counted===expectedCash(s)||p.note.length>=3),'count_reason');
    Object.assign(s,p,{closed_at:now});
    return;
  }
  requireValue(s.currency===currency,'currency_changed');
  requireValue(!tickets.some(t=>t.id===id),'shift_changed');
  const t={...base,session_id:s.id,cashier,created_at:now};
  const refund=action==='refund';
  if(refund){
    const old=tickets.find(o=>here(o)&&o.id===p.ticket&&!o.refund_of&&o.currency===currency&&
      (o.cashier===cashier||canPos(app,'manage')));
    requireValue(old&&canPos(app,'refund')&&p.note.length>=3&&!old.refunded_at,'invalid_return');
    requireValue(JSON.stringify(p.prior||{})===JSON.stringify(old.returned||{}),'shift_changed');
    const result=refundBreakdown(old,p.quantities||refundable(old));
    requireValue(expectedCash(s)>=result.ticket.cash,'cash_short');
    Object.assign(t,result.ticket,{discount:old.discount,refund_of:old.id,reason:p.note});
    tickets[tickets.indexOf(old)]={...old,returned:result.returned,refunded_at:result.complete?now:null};
  }else{
    requireValue(action==='sale'&&p.lines.length>0&&p.lines.length<=50&&new Set(p.lines.map(l=>l.item_id)).size===p.lines.length);
    requireValue(Number.isInteger(p.discount)&&p.discount>=0&&p.discount<=99&&(!p.discount||canPos(app,'discount')));
    t.lines=p.lines.map(({item_id,units,price})=>{
      const item=items[itemIndex(item_id)];
      requireValue(item&&Number.isInteger(units)&&units>0&&units<=1000000&&units<=item.units,'insufficient_stock');
      requireValue(expiry(app,item)!=='expired','lot_expired');
      requireValue(price===catalog[priceIndex(item_id)]?.price,'price_changed');
      const net=netPrice(price,p.discount);
      requireValue(net>=1);
      return {item_id,units,price:net,sku:item.sku,name:item.name,variant:item.variant,lot:item.lot,depot:depotOf(item)};
    });
    t.total=t.lines.reduce((sum,l)=>sum+l.price*l.units,0);
    requireValue(t.total<=limit&&Object.keys(methods).every(k=>Number.isSafeInteger(p[k])&&p[k]>=0)&&
      p.cash+p.transfer+p.card===t.total,'payment_mismatch');
    Object.assign(t,{cash:p.cash,card:p.card,transfer:p.transfer,discount:p.discount});
  }
  for(const key of Object.keys(methods))s[key]+=refund?-t[key]:t[key];
  requireValue(expectedCash(s)<=limit&&Math.abs(s.card)<=limit&&Math.abs(s.transfer)<=limit);
  tickets.push(t);
  for(const line of t.lines){
    const idx=itemIndex(line.item_id),item=items[idx];
    items[idx]={...item,units:item.units+(refund?line.units:-line.units)};
    data.stock_movements.push({id:crypto.randomUUID(),organization_id:org,item_id:item.id,units:line.units,
      kind:refund?'in':'sale',unit_price:refund?null:line.price/100,currency:refund?null:currency,
      ticket_id:id,reason:refund?'Devolución en caja':'Punto de venta',created_by:cashier,created_at:now});
  }
}

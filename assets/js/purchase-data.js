import {rows} from './operation-data.js?v=20261214i';
import {allowed} from './industries.js';

const tables=['suppliers','purchase_orders','purchase_lines','purchase_quotes','purchase_receipts','purchase_limits'];
export async function purchaseBackup(app,org){
  const sets=await Promise.all(tables.map(async key=>[key,await rows(app,org,key)]));
  return Object.fromEntries(sets);
}
export async function purchaseData(app,org){
  const [all,items]=await Promise.all([purchaseBackup(app,org),allowed(app,'stock')?rows(app,org,'stock_items'):[]]);
  const grouped=new Map();
  for(const row of all.purchase_lines){
    if(!grouped.has(row.order_id))grouped.set(row.order_id,[]);
    grouped.get(row.order_id).push(row);
  }
  const orders=all.purchase_orders.map(po=>({...po,lines:grouped.get(po.id)?.sort((a,b)=>a.seq-b.seq)||
    [{seq:1,item_id:po.item_id,subject:po.subject,quantity:po.quantity,received:po.received}]}));
  return {vendors:all.suppliers,orders,bids:all.purchase_quotes,
    receipts:all.purchase_receipts,limits:all.purchase_limits[0],items};
}
export const lineTotal=(price,units)=>Math.round(Number(price)*100)*units/100;
export const dayOf=org=>new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}).format(new Date());
export function addDays(date,days){
  const next=new Date(date+'T00:00:00Z');
  next.setUTCDate(next.getUTCDate()+Number(days));
  return next.toISOString().slice(0,10);
}
export const ordered=row=>'OC-'+row.number;
export const bidPrices=bid=>bid.unit_prices||[bid.unit_price];
export const amountsFor=(lines,prices,key='quantity')=>lines.reduce((sum,l,i)=>sum+l[key]*Math.round(prices[i]*100),0)/100;
export const bidTotal=(po,bid,key)=>amountsFor(po.lines,bidPrices(bid),key);
export function unbilled(po,expenses){
  const available=po.lines.map(l=>l.received);
  for(const bill of expenses)if(bill.purchase_id===po.id&&!bill.voided){
    (bill.purchase_quantities||[bill.purchase_units]).forEach((qty,i)=>{available[i]-=qty});
  }
  return available;
}
export function matchPrices(quantities,prices,agreed){
  return quantities.every((q,i)=>!q||Number(prices[i])===Number(agreed[i]));
}
const fail=code=>{throw Object.assign(Error(code),{code})};
export function purchaseError(error){
  const message={
    missing_quotes:'Faltan ofertas de proveedores activos para aprobar esta orden.',
    price_mismatch:'Hay precios distintos de la oferta aprobada. Revisá el comprobante antes de registrar el gasto.',
    unmatched_units:'La cantidad supera lo recibido sin facturar. Revisá las entregas y los comprobantes.',
    insufficient_stock:'No hay stock suficiente en el lote y depósito de origen para esta devolución.',
    return_reason:'Ingresá un motivo de al menos tres caracteres.',
    demo_full:'No se pudo guardar en este navegador. Revisá el espacio disponible.'
  }[error.message];
  if(message)return message;
  if(error.message==='purchase_limit')return 'Supera tu límite de aprobación. Debe autorizar la compra el propietario.';
  if(error.code==='42501')return 'Revisá los permisos para la operación y el módulo de inventario.';
  if(error.code==='23505')return 'El registro ya existe. Revisá el proveedor, la oferta o el número de comprobante.';
  if(error.code==='40001')return 'La orden cambió. Cerrá la ficha y actualizá la lista.';
  if(error.code==='23514')return 'Revisá el estado, las cantidades y los datos ingresados.';
  return 'No se pudo confirmar la operación. Actualizá antes de reintentar.';
}

export async function savePurchase(app,store,operation,fields,row){
  const org=app.activeOrganization,team=org.id;
  const table={vendor:'suppliers',limit:'purchase_limits'}[operation];
  const fresh={id:crypto.randomUUID(),organization_id:team,created_at:new Date().toISOString(),created_by:app.currentUser.id};
  if(app.mode==='supabase'){
    if(table){
      const query=app.supabase.from(table);
      const write=row?query.update(fields).eq('organization_id',team).eq('id',row.id):
        query.insert({organization_id:team,...(operation==='limit'?{}:{id:fresh.id}),...fields});
      const {error}=await write.select('id').single();
      if(error)throw error;
    }else{
      const params={team,target:row?.id||fresh.id,expected:row?.revision??0,payload:fields};
      const {error}=operation==='credit'?await app.supabase.rpc('credit_purchase',params):
        await app.supabase.rpc('purchase_step',{...params,action:operation});
      if(error)throw error;
    }
    return;
  }
  const changed=new Map();
  const edit=name=>{
    if(!changed.has(name))changed.set(name,structuredClone(app.data[name]||[]));
    return changed.get(name);
  };
  const insert=(name,values)=>edit(name).push({...fresh,...values});
  const record=(table,id)=>edit(table).find(r=>r.id===id&&r.organization_id===team);
  const key=s=>s.trim().toLowerCase();
  if(operation==='vendor'){
    if(store.vendors.some(v=>v.id!==row?.id&&(key(v.name)===key(fields.name)||(fields.tax_id&&key(v.tax_id)===key(fields.tax_id)))))fail('23505');
    if(row)Object.assign(record(table,row.id),fields);
    else insert(table,{...fields,active:true});
  }else if(operation==='limit'){
    if(row)Object.assign(record(table,row.id),fields);
    else insert(table,fields);
  }else if(operation==='request'){
    const {lines,...header}=fields;
    const quantity=lines.reduce((sum,l)=>sum+l.quantity,0);
    if(!lines.length||lines.length>40||quantity>1000000)fail('23514');
    insert('purchase_orders',{...header,subject:lines[0].subject,item_id:lines.length===1?lines[0].item_id:null,
      quantity,received:0,status:'requested',revision:1});
    lines.forEach((l,i)=>insert('purchase_lines',{...l,id:crypto.randomUUID(),order_id:fresh.id,seq:i+1,received:0}));
  }else{
    const po=record('purchase_orders',row.id);
    if(!po||po.revision!==row.revision)fail('40001');
    const bid=store.bids.find(b=>b.order_id===po.id&&b.id===(po.quote_id||fields.quote_id));
    const vendor=store.vendors.find(v=>v.id===(bid?.supplier_id||fields.supplier_id));
    if(operation==='quote'&&po.status==='requested'){
      if(!vendor?.active||bidTotal(row,fields)>=1e12)fail('23514');
      if(store.bids.some(b=>b.order_id===row.id&&b.supplier_id===vendor.id))fail('23505');
      insert('purchase_quotes',{...fields,unit_price:fields.unit_prices[0],order_id:po.id});
    }else if(operation==='approve'&&po.status==='requested'&&bid&&vendor?.active){
      const active=store.bids.filter(b=>b.order_id===po.id&&store.vendors.some(v=>v.id===b.supplier_id&&v.active));
      if(active.length<(app.data.industry?.purchase_offers??1))fail('missing_quotes');
      const cap=store.limits?.[po.currency.toLowerCase()];
      if(app.currentMembership?.role!=='owner'&&cap!=null&&bidTotal(row,bid)>cap)fail('purchase_limit');
      const number=store.orders.reduce((max,p)=>Math.max(max,p.number||0),0)+1;
      Object.assign(po,{number,quote_id:bid.id,approved_on:dayOf(org),status:'approved',supplier_snapshot:{...vendor}});
    }else if(operation==='cancel'&&['approved','requested'].includes(po.status)){
      po.status='cancelled';
    }else if(bid&&['receive','bill','return','credit'].includes(operation)&&['approved','partial','received'].includes(po.status)){
      const {quantities,reference,reason,unit_prices}=fields;
      const qty=quantities.reduce((n,q)=>n+q,0);
      const credit=operation==='credit',expense=credit&&record('expenses',fields.expense_id);
      if(credit&&(!expense||expense.voided||expense.purchase_id!==po.id||!app.hasPermission('billing.write')||
        !app.hasPermission('billing.view')||(expense.paid_on||null)!==fields.paid_on))fail('42501');
      const available=credit?expense.purchase_quantities||[expense.purchase_units]:
        operation==='receive'?row.lines.map(l=>l.quantity-l.received):unbilled(row,app.data.expenses||[]);
      if(!qty||quantities.length!==row.lines.length||quantities.some((q,i)=>!Number.isInteger(q)||q<0||q>available[i]))fail('unmatched_units');
      if(operation==='bill'){
        if(!matchPrices(quantities,unit_prices,bidPrices(bid)))fail('price_mismatch');
        if(app.data.expenses?.some(e=>e.supplier_id===bid.supplier_id&&!e.voided&&key(e.supplier_reference)===key(reference)))fail('23505');
        insert('expenses',{purchase_id:po.id,supplier_id:bid.supplier_id,purchase_units:qty,purchase_quantities:quantities,supplier_reference:reference,
          supplier:po.supplier_snapshot.name,description:ordered(po)+' · '+reference+' · '+po.subject,
          amount:amountsFor(quantities.map(quantity=>({quantity})),unit_prices),currency:po.currency,due_on:fields.due_on,project_id:po.project_id});
      }else{
        const returning=operation==='return'||credit,sign=returning?-1:1;
        if(credit){
          if(edit('expenses').some(x=>x.supplier_id===bid.supplier_id&&x.credit_notes?.some(n=>key(n.reference)===key(reference))))fail('23505');
          const amount=amountsFor(quantities.map(quantity=>({quantity})),bidPrices(bid));
          expense.credited_amount=(Math.round((expense.credited_amount||0)*100)+Math.round(amount*100))/100;
          expense.purchase_quantities=available.map((q,i)=>q-quantities[i]);
          (expense.credit_notes??=[]).push({reference,reason,quantities,amount,created_by:fresh.created_by,
            created_at:fresh.created_at,after_payment:Boolean(expense.paid_on)});
        }
        if(!app.hasPermission('purchases.receive')||returning&&!app.hasPermission('purchases.return'))fail('42501');
        if(returning&&(!reason||reason.length<3))fail('return_reason');
        if(store.receipts.some(r=>r.order_id===po.id&&key(r.reference)===key(reference)))fail('23505');
        quantities.forEach((units,i)=>{
          if(!units)return;
          const line=row.lines[i];
          if(line.item_id){
            const item=record('stock_items',line.item_id);
            if(!item||!allowed(app,'stock','write'))fail('42501');
            item.units+=sign*units;
            if(item.units<0)fail('insufficient_stock');
            insert('stock_movements',{id:crypto.randomUUID(),item_id:item.id,units,kind:returning?'out':'in',
              purchase_receipt_id:fresh.id,reason:(returning?'Devolución ':'Recepción ')+ordered(po)+' · '+reference});
          }else if(returning)fail('23514');
          if(line.id)record('purchase_lines',line.id).received+=sign*units;
        });
        insert('purchase_receipts',{order_id:po.id,quantity:qty,quantities,reference,is_return:returning,reason});
        po.received+=sign*qty;
        po.status=po.received===po.quantity?'received':'partial';
      }
    }else fail('23514');
    po.revision++;
  }
  const previous={};
  for(const [key,list] of changed){previous[key]=app.data[key];app.data[key]=list}
  try{app.saveDemo()}catch{Object.assign(app.data,previous);fail('demo_full')}
}

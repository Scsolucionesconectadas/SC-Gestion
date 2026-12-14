import {rows} from './operation-data.js?v=20261214g';
import {allowed} from './industries.js';

const tables=['suppliers','purchase_orders','purchase_quotes','purchase_receipts','purchase_limits'];
export async function purchaseBackup(app,org){
  const sets=await Promise.all(tables.map(async key=>[key,await rows(app,org,key)]));
  return Object.fromEntries(sets);
}
export async function purchaseData(app,org){
  const [all,items]=await Promise.all([purchaseBackup(app,org),allowed(app,'stock')?rows(app,org,'stock_items'):[]]);
  return {vendors:all.suppliers,orders:all.purchase_orders,bids:all.purchase_quotes,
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
export const openQty=(po,expenses)=>po.received-expenses.filter(e=>e.purchase_id===po.id&&!e.voided).reduce((n,e)=>n+e.purchase_units,0);
const fail=code=>{throw Object.assign(Error(code),{code})};
export function purchaseError(error){
  if(error.message==='purchase_limit')return 'Supera tu límite de aprobación. Debe autorizar la compra el propietario.';
  if(error.code==='42501')return 'Revisá los permisos para la operación y el módulo de inventario.';
  if(error.code==='23505')return 'El registro ya existe. Revisá el proveedor, la oferta o el número de comprobante.';
  if(error.code==='40001')return 'La orden cambió. Cerrá la ficha y actualizá la lista.';
  if(error.code==='23514')return 'Revisá el estado, las cantidades y los datos ingresados.';
  return 'No se pudo confirmar la operación. Actualizá antes de reintentar.';
}

export async function savePurchase(app,store,operation,fields,row){
  const org=app.activeOrganization,team=org.id;
  const table={vendor:'suppliers',request:'purchase_orders',limit:'purchase_limits'}[operation];
  const fresh={id:crypto.randomUUID(),organization_id:team,created_at:new Date().toISOString(),created_by:app.currentUser.id};
  if(app.mode==='supabase'){
    if(table){
      const query=app.supabase.from(table);
      const write=row?query.update(fields).eq('organization_id',team).eq('id',row.id):
        query.insert({organization_id:team,...(operation==='limit'?{}:{id:fresh.id}),...fields});
      const {error}=await write.select('id').single();
      if(error)throw error;
    }else{
      const {error}=await app.supabase.rpc('purchase_step',{team,target:row.id,expected:row.revision,action:operation,payload:fields});
      if(error)throw error;
    }
    return;
  }
  const data=app.data,insert=(name,values)=>(data[name]??=[]).push({...fresh,...values});
  const key=s=>s.trim().toLowerCase();
  if(operation==='vendor'){
    if(store.vendors.some(v=>v.id!==row?.id&&(key(v.name)===key(fields.name)||(fields.tax_id&&key(v.tax_id)===key(fields.tax_id)))))fail('23505');
    if(row)Object.assign(row,fields);
    else insert(table,{...fields,active:true});
  }else if(operation==='limit'){
    if(row)Object.assign(row,fields);
    else insert(table,fields);
  }else if(operation==='request'){
    insert(table,{...fields,received:0,status:'requested',revision:1});
  }else{
    const bid=store.bids.find(b=>b.order_id===row.id&&b.id===(row.quote_id||fields.quote_id));
    const vendor=store.vendors.find(v=>v.id===(bid?.supplier_id||fields.supplier_id));
    const qty=fields.quantity;
    if(operation==='quote'&&row.status==='requested'){
      if(!vendor?.active||lineTotal(fields.unit_price,row.quantity)>=1e12)fail('23514');
      if(store.bids.some(b=>b.order_id===row.id&&b.supplier_id===vendor.id))fail('23505');
      insert('purchase_quotes',{...fields,order_id:row.id});
    }else if(operation==='approve'&&row.status==='requested'&&bid&&vendor?.active){
      const number=store.orders.reduce((max,p)=>Math.max(max,p.number||0),0)+1;
      Object.assign(row,{number,quote_id:bid.id,approved_on:dayOf(org),status:'approved',supplier_snapshot:{...vendor}});
    }else if(operation==='cancel'&&['approved','requested'].includes(row.status)){
      row.status='cancelled';
    }else if(operation==='receive'&&['approved','partial'].includes(row.status)&&qty>0&&row.received+qty<=row.quantity){
      if(store.receipts.some(r=>r.order_id===row.id&&key(r.reference)===key(fields.reference)))fail('23505');
      if(row.item_id){
        const item=store.items.find(i=>i.id===row.item_id);
        if(!item||!allowed(app,'stock','write'))fail('42501');
        item.units+=qty;
        insert('stock_movements',{item_id:item.id,units:qty,kind:'in'});
      }
      insert('purchase_receipts',{order_id:row.id,quantity:qty,reference:fields.reference});
      row.received+=qty;
      row.status=row.received===row.quantity?'received':'partial';
    }else if(operation==='bill'&&bid&&qty>0&&qty<=openQty(row,data.expenses||[])){
      if(data.expenses?.some(e=>e.supplier_id===bid.supplier_id&&!e.voided&&key(e.supplier_reference)===key(fields.reference)))fail('23505');
      insert('expenses',{purchase_id:row.id,supplier_id:bid.supplier_id,purchase_units:qty,supplier_reference:fields.reference,
        supplier:row.supplier_snapshot.name,description:ordered(row)+' · '+fields.reference+' · '+row.subject,
        amount:lineTotal(bid.unit_price,qty),currency:row.currency,due_on:fields.due_on,project_id:row.project_id});
    }else fail('23514');
    row.revision++;
  }
  app.saveDemo();
}

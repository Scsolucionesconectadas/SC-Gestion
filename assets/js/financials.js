// Amounts used for arithmetic are integer cents. The public invoice helpers return currency units.
export const cents=value=>Math.round(Number(value)*100);
const ledgerKey=row=>[row.organization_id,row.invoice_id||row.id,row.currency].join('/');
const charge=row=>['invoice','debit_note'].includes(row.document_type??'invoice');
const issued=row=>['issued','overdue','partially_paid','paid'].includes(row.status);
export const normalizeReference=value=>String(value||'').trim().toLowerCase();

export function invoiceBalances(invoices,payments){
  const sums=new Map();
  for(const payment of payments){
    const key=ledgerKey(payment);
    sums.set(key,(sums.get(key)||0)+cents(payment.amount));
  }
  return invoices.map(row=>{
    const paid=sums.get(ledgerKey(row))||0;
    const collectible=issued(row)&&charge(row)&&row.status!=='paid';
    const signed=charge(row)?1:row.document_type==='credit_note'?-1:0;
    const net=issued(row)?signed*cents(row.total):0;
    return {...row,collected:paid/100,collectible,netIssued:net/100,
      balance:collectible?Math.max(0,net-paid)/100:0};
  });
}

// Use posting order for the running balance, independent of a backdated payment date.
export function paymentHistory(invoice,payments){
  let remaining=cents(invoice.total);
  return payments.filter(p=>ledgerKey(p)===ledgerKey(invoice))
    .sort((a,b)=>Date.parse(a.created_at||a.paid_at)-Date.parse(b.created_at||b.paid_at)||a.id.localeCompare(b.id))
    .map(p=>{
      remaining-=cents(p.amount);
      return {...p,remaining:remaining/100};
    });
}

export function acceptedVersion(project,data,milestones){
  const source=milestones.find(m=>m.source_proposal_id&&m.organization_id===project.organization_id&&m.project_id===project.id);
  const quote=data.proposals.find(q=>q.organization_id===project.organization_id&&q.converted_project_id===project.id&&
    q.status==='aceptada'&&(!source||q.id===source.source_proposal_id));
  if(!quote)return null;
  const version=source?.source_version??quote.version;
  const snapshot=data.proposalVersions.find(v=>v.organization_id===project.organization_id&&v.proposal_id===quote.id&&
    Number(v.version)===Number(version))?.snapshot;
  const saved=snapshot?.proposal;
  const original=snapshot?.totals?.total!=null?{...saved,amount:snapshot.totals.total,subtotal_cost:snapshot.totals.cost}:
    saved?.amount!=null?saved:Number(quote.version)===Number(version)?quote:null;
  if(!original||original.amount==null||original.currency!==project.currency)return null;
  return {version,code:original.document_code||quote.document_code,amount:cents(original.amount),
    plannedCost:original.subtotal_cost==null?null:cents(original.subtotal_cost)};
}

export function projectLedger(project,entries,costs,expenses,invoices,payments){
  const belongs=row=>row.project_id===project.id&&row.organization_id===project.organization_id;
  const rows=new Map();
  const group=currency=>{
    if(!rows.has(currency))rows.set(currency,{currency,labor:0,expenses:0,billed:0,credits:0,paid:0,due:0,missing:0});
    return rows.get(currency);
  };
  const base=group(project.currency);
  const snapshots=new Map(costs.filter(belongs).map(c=>[c.entry_id,c]));
  const people=new Map(),missing=[];
  let other=0;
  for(const entry of entries){
    if(!belongs(entry)||entry.review_state!=='approved')continue;
    const cost=snapshots.get(entry.id);
    const currency=cost?.currency||project.currency;
    if(cost){
      group(currency).labor+=cents(cost.amount);
      if(currency!==project.currency)other++;
    }else{base.missing++;missing.push(entry)}
    const key=[entry.user_id,cost?.rate_id,currency].join('/');
    if(!people.has(key))people.set(key,{id:entry.user_id,rate:cost?.rate_id,currency,hours:0,amount:cost?0:null});
    const person=people.get(key);
    person.hours+=cents(entry.hours);
    if(cost)person.amount+=cents(cost.amount);
  }
  for(const expense of expenses){
    if(!belongs(expense)||expense.voided)continue;
    const net=cents(expense.amount)-cents(expense.credited_amount||0);
    group(expense.currency).expenses+=net;
    if(net&&expense.currency!==project.currency)other++;
  }
  for(const i of invoiceBalances(invoices.filter(belongs),payments)){
    if(!issued(i))continue;
    if(!charge(i)&&i.document_type!=='credit_note')continue;
    const bucket=group(i.currency);
    bucket.billed+=cents(i.netIssued);
    if(i.document_type==='credit_note')bucket.credits+=cents(i.total);
    bucket.paid+=cents(i.collected);
    bucket.due+=cents(i.balance);
  }
  const budget=project.budget==null?null:cents(project.budget);
  const margin=missing.length||other||budget==null?null:budget-base.labor-base.expenses;
  return {rows:[...rows.values()],people:[...people.values()],missing,other,budget,margin,labor:base.labor,spending:base.expenses};
}

export function supportBalance(usage,notice=80){
  const limit=cents(usage.hours_included),used=cents(usage.used_hours);
  return {limit:limit/100,used:used/100,available:Math.max(0,limit-used)/100,
    excess:Math.max(0,used-limit)/100,percent:limit?Math.round(100*used/limit):null,
    warning:limit?100*used>=notice*limit:used>0};
}

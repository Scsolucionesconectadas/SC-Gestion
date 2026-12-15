import {openRecord} from './record-dialog.js?v=20261214zc';
import {invoiceBalances,paymentHistory} from './financials.js?v=20261214r';

const methods={cash:'Efectivo',card:'Tarjeta',transfer:'Transferencia',other:'Otro'};
const method=p=>methods[p.method]||'Otro';
const code=p=>'RC-'+p.id.replace(/[^a-z0-9]/gi,'').slice(0,12).toUpperCase();

import {pdfLogo,placeLogo} from './brand.js?v=20261214x';
export function showCollections(app,id,showAction,PDF){
  const {esc,money,fmtDateTime}=app.format;
  const org=app.activeOrganization,user=app.currentUser?.id,store=app.data;
  const current=()=>org&&user&&app.currentUser?.id===user&&app.activeOrganization?.id===org.id&&
    store===app.data&&!store.collectionsUnavailable&&app.hasPermission('billing.view');
  if(!current())return;
  const document=store.invoices.find(i=>i.id===id&&i.organization_id===org.id);
  if(!document)return;
  const [invoice]=invoiceBalances([document],store.payments);
  const history=paymentHistory(document,store.payments);
  const customer=store.clients.find(c=>c.organization_id===org.id&&c.id===invoice.client_id);
  const label=customer?.business_name||'Sin cliente visible';
  const amount=n=>money(n,invoice.currency);
  showAction('Historial de cobros',invoice.internal_number,`<section class="fin-history">
    <b>${esc(label)} · ${esc(invoice.currency)}</b>
    <div class="fin-totals">${[['Total',invoice.total],['Cobrado',invoice.collected],['Saldo actual',invoice.balance]]
      .map(([k,v])=>`<div><span>${k}</span><strong>${esc(amount(v))}</strong></div>`).join('')}</div>
    <p>Orden de registro · Recibos internos sin validez fiscal</p>
    ${history.map((p,i)=>`<article>
      <div><b>${code(p)} · ${esc(method(p))}</b>
        <small>${esc(fmtDateTime(p.paid_at))}${p.reference?' · '+esc(p.reference):''}</small></div>
      <div><strong>${esc(amount(p.amount))}</strong><small>Saldo posterior ${esc(amount(p.remaining))}</small></div>
      <div class="sc-actions"><button type="button" class="mini-btn" data-payment-log="${i}">Respaldo</button>
      <button type="button" class="mini-btn" data-receipt="${i}" aria-label="Descargar recibo ${code(p)} en PDF">Recibo PDF</button></div>
    </article>`).join('')||'<p>Sin cobros registrados.</p>'}
    <p role="status"></p></section>`);
  const root=window.document.querySelector('#actionBody .fin-history');
  root.onclick=async event=>{
    const proof=event.target.closest('[data-payment-log]');
    if(proof&&current()){
      const row=history[Number(proof.dataset.paymentLog)];
      if(row)openRecord(app,proof,'payment',row,code(row)+' · '+invoice.currency+' '+amount(row.amount));
      return;
    }
    const button=event.target.closest('[data-receipt]');
    if(!button||button.disabled||!current())return;
    const payment=history[Number(button.dataset.receipt)];
    if(!payment)return;
    button.disabled=true;
    try{
      const doc=new PDF({unit:'mm',format:'a4',compress:true});
      placeLogo(doc,await pdfLogo(org),16,13,30,16);
      if(!current()||!root.isConnected||window.document.getElementById('actionModal').hidden)return;
      doc.setTextColor(26,47,65);doc.setFont('helvetica','bold');doc.setFontSize(12);
      doc.text(doc.splitTextToSize(org.name,130).slice(0,2),194,20,{align:'right'});
      doc.setDrawColor(29,124,192);doc.line(16,36,194,36);
      doc.setFontSize(21);doc.text('Recibo de cobro',16,52);
      doc.setFontSize(12);doc.text(code(payment),194,52,{align:'right'});
      doc.setFont('helvetica','normal');doc.setFontSize(10);
      const rows=[['Cliente',label],['Comprobante',invoice.internal_number],['Fecha del cobro',fmtDateTime(payment.paid_at)],
        ['Medio',method(payment)],['Referencia',payment.reference||'Sin referencia'],['Moneda',invoice.currency],
        ['Total del documento',amount(invoice.total)],['Saldo posterior al registro',amount(payment.remaining)]];
      let y=69;
      for(const [key,value] of rows){
        doc.setTextColor(83,99,118);doc.text(key,16,y);
        const lines=doc.splitTextToSize(String(value).replace(/\s+/g,' '),112).slice(0,4);
        doc.setTextColor(26,47,65);doc.text(lines,80,y);
        y+=11+5*(lines.length-1);
      }
      doc.setFillColor(229,243,255);doc.roundedRect(16,y,178,24,3,3,'F');
      doc.setFont('helvetica','bold');doc.setFontSize(13);
      doc.text('Importe recibido',22,y+15);doc.text(amount(payment.amount),188,y+15,{align:'right'});
      doc.setFontSize(9);doc.text('DOCUMENTO INTERNO NO FISCAL',16,y+36);
      doc.setFont('helvetica','normal');doc.text('Identificador del pago · '+payment.id,16,y+44);
      doc.save(code(payment)+'.pdf');
    }catch{if(current())root.querySelector('[role=status]').textContent='No se pudo generar el recibo. Volvé a intentar.'}
    finally{button.disabled=false}
  };
}

import {jsPDF} from 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm';
import {ordered,addDays,lineTotal} from './purchase-data.js';

export async function downloadOrder(org,order,bid,live){
  const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  const vendor=order.supplier_snapshot;
  const amount=value=>order.currency+' '+Number(value).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=value=>value.split('-').reverse().join('/');
  function text(value,x,y,size=11,bold=false,width=175,align='left'){
    doc.setFont('helvetica',bold?'bold':'normal');
    doc.setFontSize(size);
    const safe=String(value||'').replace(/[\x00-\x1f]/g,' ');
    doc.text(doc.splitTextToSize(safe,width),x,y,{align});
  }
  const logo=new Image();
  logo.src='./assets/img/sc-isotipo-color.webp';
  await logo.decode();
  doc.addImage(logo,'WEBP',17,12,30,16);
  doc.setTextColor('#1e3345');
  text(org.name,193,19,13,true,125,'right');
  doc.setDrawColor('#d6e0eb');doc.line(17,37,193,37);
  text('Orden de compra',17,55,22,true);
  text(ordered(order),193,55,16,true,63,'right');
  text('Aprobada el '+date(order.approved_on),17,65,10);
  doc.setFillColor('#f1f6fa');doc.roundedRect(17,76,176,46,3,3,'F');
  text('PROVEEDOR',22,85,9,true);
  text(vendor.name,22,94,12,true,164);
  text([vendor.tax_id,vendor.phone].filter(Boolean).join(' · '),22,113,10,false,164);
  text('CONCEPTO',17,137,9,true);
  text(order.subject,17,147,12,false,172);
  text('Cantidad',17,175,10,true);text('Precio unitario',80,175,10,true);text('Subtotal',193,175,10,true,40,'right');
  const total=amount(lineTotal(bid.unit_price,order.quantity));
  text(order.quantity,17,184);
  text(amount(bid.unit_price),80,184);
  text(total,193,184,11,false,58,'right');
  doc.line(17,194,193,194);
  text('Total acordado',17,207,13,true);text(total,193,207,15,true,95,'right');
  text('Entrega prevista · '+date(addDays(order.approved_on,bid.lead_days)),17,230);
  text('Condición de pago · '+(bid.terms_days?bid.terms_days+' días':'Contado'),17,240);
  doc.line(17,265,193,265);
  text('SC Gestión · Orden interna de compra sin validez fiscal',17,275,9);
  if(live())doc.save(ordered(order)+'.pdf');
}

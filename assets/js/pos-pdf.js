import {jsPDF} from 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm';
import {methods,receiptCode} from './pos-data.js?v=20261214i';

export async function downloadTicket(org,t,shift,seller,current){
  const doc=new jsPDF({unit:'mm',format:[85,180],compress:true});
  const fmt=n=>t.currency+' '+(n/100).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const logo=new Image();
  logo.src='./assets/img/sc-isotipo-color.webp';
  await logo.decode();
  doc.addImage(logo,'WEBP',32,5,21,11);
  let y=22;
  function text(value,bold=false,center=false){
    doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(bold?10:9);
    for(const row of doc.splitTextToSize(String(value).replace(/[\x00-\x1f]/g,' '),73)){
      if(y>171){doc.addPage();y=10;doc.text(receiptCode(t),6,y);y+=7}
      doc.text(row,center?42.5:6,y,{align:center?'center':'left'});y+=4.6;
    }
  }
  text(org.name,true,true);text(receiptCode(t),true,true);
  text(new Date(t.created_at).toLocaleString('es-AR',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'}),false,true);
  text(shift.register+' · '+(seller||'Vendedor'));
  if(t.refund_of)text('Devolución de '+receiptCode({id:t.refund_of})+' · '+t.reason,true);
  for(const line of t.lines){
    y+=2;
    text(line.name+' · '+line.sku,true);
    text([line.variant,line.lot,line.depot].filter(Boolean).join(' · '));
    text(line.units+' x '+fmt(line.price)+' = '+fmt(line.units*line.price));
  }
  y+=4;
  if(t.discount)text('Descuento incluido · '+t.discount+' %');
  text((t.refund_of?'Reintegro':'Total')+' · '+fmt(t.total),true);
  for(const [key,label] of Object.entries(methods))if(t[key])text(label+' · '+fmt(t[key]));
  y+=4;text('Comprobante interno sin validez fiscal',false,true);
  if(current())doc.save(receiptCode(t)+'.pdf');
}

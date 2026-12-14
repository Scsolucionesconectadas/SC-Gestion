import {jsPDF} from 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm';
import {ordered,addDays,lineTotal,bidPrices,bidTotal} from './purchase-data.js?v=20261214j';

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
  const prices=bidPrices(bid);
  let y=135;
  function header(){
    doc.setFillColor('#e8f2fc');doc.roundedRect(17,y-6,176,10,1,1,'F');
    text('CONCEPTO',19,y,9,true);text('UDS.',108,y,9,true,20,'right');
    text('UNITARIO',149,y,9,true,40,'right');text('SUBTOTAL',191,y,9,true,40,'right');
    y+=12;
  }
  function nextPage(){
    doc.addPage();text(ordered(order)+' · '+org.name,17,17,11,true,175);y=34;
  }
  header();
  order.lines.forEach((line,i)=>{
    doc.setFont('helvetica','normal');doc.setFontSize(10);
    const height=doc.splitTextToSize(line.subject,70).length*4.4+7;
    if(y+height>254){nextPage();header()}
    text(line.subject,19,y,10,false,70);
    text(String(line.quantity),108,y,9,false,19,'right');
    text(amount(prices[i]),149,y,8.5,false,40,'right');
    text(amount(lineTotal(prices[i],line.quantity)),191,y,8.5,true,40,'right');
    y+=height;doc.line(17,y-6,193,y-6);
  });
  if(y+42>260)nextPage();
  text('Total acordado',17,y+5,13,true);text(amount(bidTotal(order,bid)),193,y+5,13,true,90,'right');
  text('Entrega prevista · '+date(addDays(order.approved_on,bid.lead_days)),17,y+19);
  text('Condición de pago · '+(bid.terms_days?bid.terms_days+' días':'Contado'),17,y+28);
  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    doc.setPage(i);doc.line(17,265,193,265);
    text('SC Gestión · Orden interna de compra sin validez fiscal',17,275,9);
    text(i+' / '+pages,193,275,9,false,24,'right');
  }
  if(live())doc.save(ordered(order)+'.pdf');
}

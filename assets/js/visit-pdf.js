import {jsPDF} from 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm';
import {accent,pdfLogo,placeLogo} from './brand.js?v=20261214y';
import {allowed} from './industries.js';

export async function visitPdf(app,job,entry){
  const org=app.activeOrganization,user=app.currentUser?.id;
  const permitted=()=>org?.id===app.activeOrganization?.id&&user===app.currentUser?.id&&allowed(app,'orders')&&
    entry.kind==='report'&&entry.job_id===job.id&&entry.organization_id===org.id&&job.organization_id===org.id;
  if(!permitted())return;
  const logo=await pdfLogo(org);
  if(!permitted())return;
  const doc=new jsPDF({unit:'mm',format:'a4'}),tint=accent(org.brand_color);
  const code='PS-'+entry.id.slice(0,8).toUpperCase(),ink='#1b3144';
  const customer=app.data.clients.find(c=>c.id===job.client_id&&c.organization_id===org.id);
  const stamp=new Intl.DateTimeFormat('es-AR',{timeZone:org.timezone||'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'}).format(new Date(entry.created_at));
  let y;
  function text(value,x,top,size=11,color=ink,style='normal',opts={}){
    doc.setFont('helvetica',style).setFontSize(size).setTextColor(color).text(String(value),x,top,opts);
  }
  function page(){
    doc.setFillColor(tint).rect(0,0,210,3,'F');
    if(logo)placeLogo(doc,logo,17,12,34,17);
    const width=logo?96:126;
    const lines=doc.setFont('helvetica','bold').setFontSize(13).splitTextToSize(org.name,width);
    if(lines.length>2)lines[1]=lines[1].slice(0,-3)+'...';
    lines.slice(0,2).forEach((line,i)=>text(line,logo?56:18,lines.length>1?19+i*6:22,13,ink,'bold'));
    text(code,192,22,11,tint,'bold',{align:'right'});
    doc.setDrawColor('#d1dfe8').line(18,34,192,34);
    text('Parte de servicio',18,49,22,ink,'bold');
    text('Registro del equipo · '+stamp,18,57,10,'#4b6073');
    y=70;
  }
  function block(title,content){
    if(y>253){doc.addPage();page()}
    text(title,18,y,10,tint,'bold');y+=7;
    const lines=doc.setFont('helvetica','normal').setFontSize(11).splitTextToSize(String(content),172);
    for(const line of lines){
      if(y>267){doc.addPage();page();text(title+' (continuación)',18,y,10,tint,'bold');y+=7}
      text(line,18,y);y+=5.4;
    }
    y+=6;
  }
  page();
  block('Cliente',customer?.business_name||'Sin referencia disponible');
  block('Orden de trabajo',job.title);
  block('Responsable o equipo',job.resource);
  block('Tiempo registrado',entry.minutes+' min en esta visita · '+job.minutes+' min previstos para la orden');
  block('Trabajo realizado',entry.body);
  if(entry.supplies)block('Materiales y cantidades',entry.supplies);
  block('Conformidad informada',entry.signed_by||'Sin conformidad registrada');
  const pages=doc.getNumberOfPages();
  for(let number=1;number<=pages;number++){
    doc.setPage(number).setDrawColor('#d1dfe8').line(18,275,192,275);
    text('Registro operativo interno · Sin validez fiscal ni firma digital',18,283,9,'#4b6073');
    text(number+' / '+pages,192,283,9,tint,'bold',{align:'right'});
  }
  if(permitted())doc.save(code+'.pdf');
}

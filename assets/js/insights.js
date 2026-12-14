import {catalog,periods,effects,available,queryInsight} from './insight-data.js?v=20261214v';

const el=(tag,content,cls)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!=null)node.textContent=content;
  return node;
};
const button=(label,action,cls='ins-link')=>{
  const b=el('button',label,cls);
  b.type='button';b.onclick=action;
  return b;
};
function select(label,options,value){
  const s=el('select');
  s.setAttribute('aria-label',label);
  for(const [k,v] of Object.entries(options))s.add(new Option(v,k));
  s.value=value;
  return s;
}
const period=n=>n?n+' días':'Todas las fechas';
const fmt=d=>d?d.split('-').reverse().join('/'):'Sin fecha';
const money=(unit,n)=>unit+' '+Number(n).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
const messages={
  denied:'Ya no tenés acceso a esta consulta. Revisá tu empresa y tus permisos.',
  incomplete:'Faltan datos para calcular el resultado. Actualizá la vista.',
  stale_rule:'Otro propietario cambió esta regla. Actualizá y revisá la nueva versión.',
  limit:'Llegaste al límite de consultas. Volvé a intentar en un minuto.',
  missing:'El servidor todavía no tiene instalada la función de consultas.'
};

function source(app,key,close){
  close();
  if(catalog[key].view==='operations')document.querySelector('#industryHome [data-module="'+key+'"]')?.click();
  else app.setView(catalog[key].view);
}

function detailRow(app,key,r,close){
  const row=el('div',null,'ins-row'),info=el('div');
  info.append(el('b',r.title),el('small',r.detail));
  row.append(info,el('span',fmt(r.ref_date)));
  if(r.amount!=null&&r.currency)row.append(el('b',money(r.currency,r.amount)));
  const attr={tasks:'taskOpen',clients:'clientOpen',follow:'open',today:'open',quotes:'quotePdf'}[key];
  const collection={tasks:'tasks',clients:'clients',follow:'prospects',today:'prospects',quotes:'proposals',billing:'invoices'}[key];
  // Existing detail handlers need a local record. An uncached page still has the module link.
  if(collection&&app.data[collection]?.some(item=>item.id===r.record_id&&item.organization_id===app.activeOrganization.id)){
    const open=button(key==='quotes'?'Descargar PDF':'Ver detalle',()=>{
      close();
      if(key!=='billing')return;
      app.setView('billing');
      const target=Array.from(document.querySelectorAll('[data-invoice-source]'))
        .find(n=>n.dataset.invoiceSource===r.record_id&&n.getClientRects().length);
      if(target){target.tabIndex=-1;target.focus();target.scrollIntoView({block:'center'})}
    });
    if(attr)open.dataset[attr]=r.record_id;
    row.append(open);
  }
  return row;
}

function compare(box,data,span,topic){
  const {total,previous,undated}=data;
  const area=el('div',null,'ins-numbers'),summary=el('div');
  summary.append(el('strong',total),el('span',total===1?'registro':'registros'));
  for(const [unit,n] of Object.entries(data.money))summary.append(el('b',money(unit,n)));
  area.append(summary);
  if(span){
    const graph=el('div',null,'ins-bars');
    for(const [label,n] of [['Últimos '+period(span),total],['Período anterior',previous]]){
      const line=el('div'),bar=el('i');
      bar.style.width=(100*n/Math.max(1,total,previous))+'%';
      line.append(el('span',label),bar,el('b',n));
      graph.append(line);
    }
    area.append(graph);
  }
  box.append(area);
  if(span)box.append(el('small','Estado actual según fecha de '+topic.date+'. Se comparan dos períodos consecutivos hasta el '+fmt(data.day)+'.'));
  if(undated)box.append(el('small','Sin fecha de '+topic.date+' · '+undated+(span?' fuera del período.':' incluidos en el total.')));
}

function editor(box,rule,span,run,preview,wasSaved){
  const panel=el('details',null,'ins-rule');
  panel.open=Boolean(preview||wasSaved);
  panel.append(el('summary','Regla del informe · '+effects[rule.effect]));
  const form=el('form'),min=el('input'),effect=select('Acción de la regla',effects,rule.effect);
  min.type='number';min.min=1;min.max=10000;min.required=true;min.value=rule.minimum;
  const go=button('Vista previa',null,'btn btn-secondary');
  go.type='submit';
  for(const [text,input] of [['Mínimo de registros',min],['Al abrir el informe',effect]]){
    const label=el('label',text);label.append(input);form.append(label);
  }
  form.append(go);panel.append(el('p','Para toda la empresa · '+period(span)+'. Cada persona ve solo sus registros autorizados.'),form);
  const args=()=>({behavior:effect.value,threshold:Number(min.value),expected:rule.revision});
  form.onsubmit=e=>{e.preventDefault();run('preview',args())};
  if(preview){
    const confirmation=el('div',null,'ins-confirm');
    const outcome=preview.effect?effects[preview.effect]:rule.effect==='off'?'Se desactivará la regla':'No se alcanza el mínimo';
    confirmation.append(el('span','Simulación · '+preview.total+' registros. '+outcome+'.'),
      button('Confirmar y guardar',()=>run('save',args()),'btn btn-primary'));
    form.oninput=()=>confirmation.remove();
    panel.append(confirmation);
  }
  if(wasSaved)panel.append(el('p','Regla guardada para esta empresa.'));
  box.append(panel);
}

function showHistory(box,events){
  const names={help:'Ayuda',report:'Consulta',preview:'Simulación',save:'Regla guardada'};
  box.append(el('h3','Mis últimas consultas de este informe'));
  if(!events.length)box.append(el('p','Todavía no hay consultas registradas.'));
  for(const event of events){
    const line=el('div',null,'ins-row');
    line.append(el('b',names[event.operation]),el('span',new Date(event.at).toLocaleString('es-AR')),
      el('small',period(event.period)+' · '+event.total+' registros · Pág. '+(event.page+1)));
    box.append(line);
  }
}

// One active request per surface. Never reuse a response across workspaces or rights changes.
export function mountInsight(app,root,valid,helpKey='',close=()=>{}){
  const report=!helpKey,normal=report?'report':'help';
  const keys=Object.keys(catalog).filter(k=>available(app,k,normal));
  if(!keys.length){root.textContent='No hay consultas disponibles con tus permisos.';return ()=>{}}
  let key=helpKey||keys[0],span=0,idx=0,active;
  const box=el('div',null,'ins-body'),host=el('div',null,'insights');
  box.tabIndex=-1;box.setAttribute('aria-live','polite');
  if(report){
    const bar=el('header',null,'ins-bar');
    const picker=select('Informe',Object.fromEntries(keys.map(k=>[k,catalog[k].label])),key);
    const range=select('Período',Object.fromEntries(periods.map(n=>[n,period(n)])),span);
    picker.onchange=()=>{key=picker.value;idx=0;run()};
    range.onchange=()=>{span=Number(range.value);idx=0;run()};
    bar.append(el('h2','Análisis operativo'),picker,range,button('Actualizar',()=>run()),button('Mi actividad',()=>run('history')));
    host.append(bar);
  }
  host.append(box);root.replaceChildren(host);
  async function run(op=normal,params={}){
    active?.abort();
    const request=active=new AbortController();
    const current=()=>active===request&&valid()&&root.contains(host)&&available(app,key,op);
    const timer=setTimeout(()=>request.abort(),12000);
    const focus=box.contains(document.activeElement);
    box.setAttribute('aria-busy','true');
    box.replaceChildren(el('p',op==='save'?'Guardando regla…':'Consultando '+catalog[key].source+'…'));
    for(const input of host.querySelectorAll('header select,header button'))input.disabled=op==='save';
    try{
      const data=await queryInsight(app,{subject:key,span,idx,op,...params},request.signal);
      if(!current())return;
      if(request.signal.aborted)throw Error('timeout');
      box.replaceChildren();
      const back=button('Volver al informe',()=>run());
      if(op==='history'){box.append(back);showHistory(box,data);return}
      const topic=catalog[key];
      const meta=el('div',null,'ins-meta');
      meta.append(el('span',[app.activeOrganization.name,topic.source,app.mode==='demo'?'Datos de prueba':'Consulta al servidor'].join(' · ')),
        button('Abrir '+topic.source+' ↗',()=>{if(current())source(app,key,close)}));
      box.append(meta);
      if(key==='today')box.append(el('small','Mis oportunidades abiertas con seguimiento para hoy o vencido.'));
      compare(box,data,span,topic);
      const rule=data.rule;
      if(op==='preview')box.append(back);
      else if(rule&&rule.effect!=='off'){
        const note=el('p',(data.effect?'Umbral alcanzado · ':'Regla · ')+rule.minimum+' o más registros · '+period(rule.period),data.effect?'ins-alert':'');
        if(span!==rule.period)note.append(' · Elegí ese período para evaluar la regla.');
        box.append(note);
      }
      if(report&&app.currentMembership.role==='owner')editor(box,rule,span,run,op==='preview'?data:null,op==='save');
      if(!data.total){box.append(el('p','No hay registros que coincidan con esta consulta.'));return}
      const details=el('details');
      details.open=!report||idx>0||data.effect==='expand';
      details.append(el('summary','Ver registros · '+data.total));
      for(const item of data.rows)details.append(detailRow(app,key,item,close));
      if(data.total>6||idx){
        const nav=el('div',null,'ins-pager'),prev=button('Anterior',()=>{idx--;run()}),next=button('Siguiente',()=>{idx++;run()});
        prev.disabled=idx===0;next.disabled=idx===199||(idx+1)*6>=data.total;
        nav.append(prev,el('span','Página '+(idx+1)+' de '+Math.ceil(data.total/6)),next);
        details.append(nav);
        if(data.total>1200)details.append(el('small','Se muestran hasta 1200 registros. Acotá el período para ver más detalle.'));
      }
      box.append(details);
    }catch(error){
      if(active!==request||!valid())return;
      const notice=el('p',messages[error.message]||'No se pudo confirmar el resultado. Revisá la conexión y actualizá.');
      notice.setAttribute('role','alert');
      box.replaceChildren(notice,button('Actualizar consulta',()=>run()));
    }finally{
      clearTimeout(timer);
      if(active===request){
        box.removeAttribute('aria-busy');
        for(const input of host.querySelectorAll('header select,header button'))input.disabled=false;
        if(focus)box.focus({preventScroll:true});
      }
    }
  }
  run();
  return ()=>{active?.abort();active=null;host.remove()};
}

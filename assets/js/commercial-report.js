// These cards describe the loaded CRM snapshot, not the period selector in operational reports.
export function commercialReport(app,prospects,{isReply,isOpportunity,isWon,isLate,stageLabel}){
  const {esc,fmtDateTime,fmtDate}=app.format;
  const summary=document.getElementById('reportKpis'),panel=document.getElementById('reportSource');
  const org=app.activeOrganization.id,byId=new Map(prospects.map(p=>[p.id,p]));
  const contacts=app.data.interactions.filter(i=>i.organization_id===org&&byId.has(i.prospect_id));
  const indicators=[
    ['Respuesta estimada','message-circle-reply',prospects.filter(isReply),'Etapa con probabilidad de al menos 35 %, sin pérdidas. No mide respuestas a correos.',true],
    ['Interesados o más','sparkles',prospects.filter(isOpportunity),'Etapa con probabilidad de al menos 50 %, sin pérdidas.',true],
    ['Cierres ganados','badge-check',prospects.filter(isWon),'Cantidad de oportunidades ganadas. Un mismo cliente puede tener más de una venta.'],
    ['Interacciones','activity',contacts,'Llamadas, reuniones y demás interacciones de estas oportunidades. En línea se consultan las últimas 1.000 interacciones.'],
    ['Seguimientos vencidos','triangle-alert',prospects.filter(isLate),'Oportunidades abiertas con fecha de seguimiento anterior a hoy.']
  ];
  summary.innerHTML=indicators.map(([label,icon,rows,description,rate],i)=>`<button type="button" class="kpi" data-source-index="${i}"
      aria-expanded="false" aria-controls="reportSource">
      <span class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-icon"><i data-lucide="${icon}"></i></span></span>
      <strong>${rate?(prospects.length?Math.round(100*rows.length/prospects.length)+' %':'—'):rows.length}</strong>
      <small>${rate?rows.length+' de '+prospects.length+ (prospects.length===1?' prospecto':' prospectos'):'Ver registros'} ↗</small></button>`).join('');
  let active,limit;
  function draw(){
    for(const btn of summary.children)btn.setAttribute('aria-expanded',String(active===btn));
    panel.hidden=!active;
    if(!active){panel.replaceChildren();return}
    const [label,,rows,description]=indicators[Number(active.dataset.sourceIndex)];
    panel.innerHTML=`<div><h3>${label}</h3><button type="button" class="mini-btn" data-close-source>Cerrar</button></div>
      <p>${description}</p><small>CRM · ${esc(app.activeOrganization.name)} · Todas las fechas cargadas · ${rows.length} ${rows.length===1?'registro':'registros'}</small>
      <div class="source-links">${rows.slice(0,limit).map(row=>{
        const p=byId.get(row.prospect_id)||row;
        const detail=row.prospect_id?row.type+' · '+fmtDateTime(row.happened_at):
          stageLabel(p.status)+(p.next_followup?' · Seguimiento '+fmtDate(p.next_followup):'');
        return `<button type="button" data-sales="prospects" data-record="${esc(p.id)}">
          <b>${esc(p.business_name)}</b><small>${esc(detail)}</small></button>`;
      }).join('')||'<p>Sin resultados para este indicador.</p>'}</div>
      ${rows.length>limit?'<button type="button" class="mini-btn" data-more-source>Ver más</button>':''}`;
  }
  function reset(){
    const prev=active;
    active=null;draw();prev?.focus();
  }
  summary.onclick=e=>{
    const btn=e.target.closest('[data-source-index]');
    if(!btn||!app.hasPermission('reports.view')||!app.hasPermission('crm.view')||app.activeOrganization.id!==org)return;
    if(btn===active)return reset();
    active=btn;limit=12;draw();panel.querySelector('[data-close-source]').focus();
  };
  panel.onclick=e=>{
    if(e.target.closest('[data-close-source]'))reset();
    if(e.target.closest('[data-more-source]')){
      const index=limit;limit+=12;draw();
      panel.querySelectorAll('[data-sales]')[index]?.focus();
    }
  };
  draw();
}

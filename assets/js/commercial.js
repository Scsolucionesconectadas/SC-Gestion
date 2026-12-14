// Use one comparison rule for CRM entry, clients and conversion. Empty fields never match.
export const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const contains=(query,...values)=>fold(values.join(' ')).includes(fold(query));
const businessKey=value=>fold(value).replace(/[^a-z0-9]+/g,' ').trim();
const phoneKey=value=>String(value||'').replace(/\D/g,'');
const emailKey=value=>String(value||'').trim().toLowerCase();
function contactKeys(row){
  const phone=phoneKey(row.phone);
  return [businessKey(row.business_name),emailKey(row.email),phone.length>=7?phone:''];
}
export function matches(person,rows){
  const requested=contactKeys(person);
  return rows.filter(row=>!row.merged_into_id&&(!person.id||row.id!==person.id)).map(item=>{
    const keys=contactKeys(item),reasons=[];
    let score=0;
    requested.forEach((value,i)=>{
      if(value&&value===keys[i]){
        reasons.push(['mismo nombre','mismo email','mismo teléfono'][i]);
        score+=[65,30,20][i];
      }
    });
    return {item,score,reasons};
  }).filter(match=>match.score).sort((a,b)=>b.score-a.score);
}
export function duplicateIds(rows){
  const seen=new Map(),ids=new Set();
  for(const item of rows)contactKeys(item).forEach((value,index)=>{
    if(!value)return;
    const key=index+'-'+value;
    if(seen.has(key)){ids.add(seen.get(key));ids.add(item.id)}
    else seen.set(key,item.id);
  });
  return ids;
}

const $=id=>document.getElementById(id);
export function quickFilter(id,rows,choices){
  const root=$(id),current=root.dataset.scope||'all';
  if(!root.childElementCount)root.append(...choices.map(([key,label])=>{
    const btn=document.createElement('button');
    btn.type='button';btn.dataset.scope=key;btn.append(label+' ',document.createElement('span'));return btn;
  }));
  let result=rows;
  for(const [key,,include] of choices){
    const values=include?rows.filter(include):rows;
    const button=root.querySelector('[data-scope="'+key+'"]');
    button.setAttribute('aria-pressed',String(key===current));
    button.lastElementChild.textContent=values.length;
    if(key===current)result=values;
  }
  return result;
}
export const layout=value=>['board','list','forecast'].includes(value)?value:'board';
export function pipelineScreen(app,items,stages,{dateLabel,ownerName,stageDays,daysFromToday}){
  const {esc,money,initials}=app.format;
  const write=app.hasPermission('crm.write');
  const chance=p=>Number(p.probability??app.stageProbability(p.status));
  const mode=layout($('pipelineModes').dataset.mode);
  const report=$('pipelineReport');
  const move=p=>write&&app.stageType(p.status)!=='won'?`<button type="button" class="deal-move" data-move="${esc(p.id)}" aria-label="Mover ${esc(p.business_name)} de etapa"><i data-lucide="arrow-right"></i></button>`:'';
  const value=p=>p.estimated_value==null?'Sin valor':esc(money(p.estimated_value,p.currency||'ARS'));
  const title=p=>`<button type="button" class="deal-name" data-open="${esc(p.id)}">${esc(p.business_name)}</button>`;
  const due=p=>{
    const late=daysFromToday(p.next_followup)<0;
    return `<span class="deal-due${late?' overdue':''}">${late?'Vencido · ':''}${esc(dateLabel(p.next_followup))}</span>`;
  };
  const staleAfter=app.activeOrganization?.settings?.pipeline?.stale_days||30;
  function card(p){
    const age=stageDays(p),owner=ownerName(p.owner_id),pct=chance(p);
    return `<article class="lead-card ${age>=staleAfter?'is-stale':''}" data-id="${esc(p.id)}">
      <div class="lead-card-title">${title(p)}<span class="probability-pill">${pct}%</span></div>
      <p>${esc(p.sector||'Sin rubro')}</p>
      <div class="lead-card-value"><strong>${value(p)}</strong><span class="stage-age">${age} d en etapa</span></div>
      <progress max="100" value="${pct}" aria-label="Probabilidad"></progress>
      <div class="lead-card-foot"><span title="${esc(owner)}"><b>${esc(initials(owner))}</b>${esc(owner.split(' ')[0])}</span>${due(p)}${move(p)}</div></article>`;
  }
  $('kanban').hidden=mode!=='board';
  report.hidden=mode==='board';report.replaceChildren();
  for(const btn of $('pipelineModes').children)btn.setAttribute('aria-pressed',String(btn.dataset.layout===mode));
  $('pipelineHint').textContent=mode==='forecast'?'Importe estimado × probabilidad. Solo oportunidades abiertas con valor.':
    mode==='list'?'Ordenadas por la próxima fecha de seguimiento.':
    write?'Arrastrá una tarjeta o usá la flecha para moverla de etapa.':'Abrí un negocio para consultar su ficha.';
  const owner=$('pipelineOwnerFilter').value,follow=$('pipelineFollowupFilter').value;
  for(const button of $('pipelineQuick').querySelectorAll('button')){
    const key=button.dataset.quick;
    button.setAttribute('aria-pressed',String(key==='all'?!owner&&!follow:key==='mine'?owner===app.currentUser?.id:key===follow));
  }
  const extra=['pipelineProbabilityFilter','pipelineCurrencyFilter','pipelineFollowupFilter'].filter(id=>$(id).value).length;
  $('extraFilterCount').textContent=extra?String(extra):'';
  if(mode==='list'){
    report.innerHTML=items.map(p=>`<article class="deal-line">
      <div>${title(p)}<small>${esc(p.next_action||'Sin próxima acción')}</small></div>
      <span>${esc(app.stageLabel(p.status))} · ${chance(p)}%</span>
      <span>${esc(ownerName(p.owner_id))}</span><b>${value(p)}</b>${due(p)}${move(p)}</article>`).join('');
  }
  if(mode==='forecast'){
    const records=items.filter(p=>app.stageType(p.status)==='open'&&p.estimated_value!=null);
    for(const currency of new Set(records.map(p=>p.currency||'ARS'))){
      const rows=records.filter(p=>(p.currency||'ARS')===currency);
      const total=rows.reduce((sum,p)=>sum+Number(p.estimated_value),0);
      const amount=n=>esc(money(n,currency));
      const content=stages.map(stage=>{
        const group=rows.filter(p=>p.status===stage.stage_key);
        if(!group.length)return '';
        const gross=group.reduce((sum,p)=>sum+Number(p.estimated_value),0);
        const weighted=group.reduce((sum,p)=>sum+Number(p.estimated_value)*chance(p)/100,0);
        return `<details><summary>${esc(stage.label)} · ${group.length}
          <progress aria-label="Participación de la etapa" max="${total||1}" value="${gross}"></progress>
          <span>Abierto <b>${amount(gross)}</b></span>
          <span>Ponderado <b>${amount(weighted)}</b></span></summary>
          ${group.map(p=>`<div>${title(p)}<span>${value(p)} × ${chance(p)}%</span></div>`).join('')}</details>`;
      }).join('');
      report.insertAdjacentHTML('beforeend',`<section class="deal-forecast"><h3>${esc(currency)} · ${amount(total)}</h3>${content}</section>`);
    }
  }
  if(!report.hidden&&!report.childElementCount)report.innerHTML='<p class="pipeline-empty">'+(mode==='forecast'?'No hay oportunidades abiertas con importe para proyectar.':'No hay oportunidades con estos filtros.')+'</p>';
  return {mode,card};
}

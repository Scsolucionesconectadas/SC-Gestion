import {modules} from './industries.js';

const labels={none:'Sin prueba',trial:'En prueba',expired:'Prueba vencida',active:'Vigente',due:'Por renovar',late:'En mora',closed:'Baja'};
export const actions={trial:'Iniciar prueba',activate:'Contratar',renew:'Renovar',retry:'Recuperar pago',fail:'Simular rechazo',support:'Registrar atención',cancel:'Dar de baja'};
const events={trial:'Inicio de prueba',activate:'Contratación',renew:'Renovación',retry:'Pago recuperado',fail:'Pago rechazado',support:'Atención',cancel:'Baja'};
const planNotes={base:'Gestión',services:'Agenda y órdenes',retail:'Inventario y ventas',complete:'Todas las operaciones'};
const planIcons={base:'layers',services:'calendar-days',retail:'store',complete:'blocks'};
export const paid=op=>['activate','renew','retry'].includes(op);
export const dateLabel=day=>day?.split('-').reverse().join('/')||'—';
export const money=(value,code)=>Number(value).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+code;
const ratio=(n,d)=>d?Math.round(n/d*100)+' %':'—';
const sum=(rows,key)=>rows.reduce((total,r)=>total+Math.round((r[key]||0)*100),0)/100;
const icon=name=>`<i aria-hidden="true" data-lucide="${name}"></i>`;
const badge=state=>`<span class="lab-badge" data-state="${state}">${labels[state]}</span>`;

export function accountsAt(accounts,rows,day){
  const latest=new Map(rows.map(item=>[item.account,item]));
  return accounts.map(account=>{
    const item=latest.get(account.id)||{revision:0};
    const t=item.terms;
    const state=t?.state==='trial'&&t.due<=day?'expired':t?.state==='active'&&t.due<=day?'due':t?.state||'none';
    return {...item,account,state,locked:item.latest>day||account.status==='archived'};
  });
}

export function dashboard(records,day,code){
  const started=records.filter(r=>r.terms);
  const paying=started.filter(r=>r.state==='active');
  const initial=started.filter(r=>r.starting);
  const kept=paying.filter(r=>r.starting&&r.continuous).length;
  const converted=started.filter(r=>r.terms.activated).length;
  const amounts=started.filter(r=>r.terms.currency===code);
  const live=amounts.filter(r=>r.state==='active');
  const mrr=sum(live.map(r=>r.terms),'fee');
  const card=(title,value,detail,glyph)=>`<div>${icon(glyph)}${title}<strong>${value}</strong><small>${detail}</small></div>`;
  return `<div class="lab-row"><h3>Cartera simulada</h3>
    <div class="lab-options" role="group" aria-label="Moneda de los importes">${['ARS','USD'].map(c=>`<button type="button" data-unit="${c}" aria-pressed="${code===c}">${c}</button>`).join('')}</div></div>
    <div class="lab-metrics">
    ${card('Ingreso mensual · MRR',money(mrr,code),live.length+(live.length===1?' vigente en ':' vigentes en ')+code,'trending-up')}
    ${card('Cobros del mes',money(sum(amounts,'collected'),code),'Al '+dateLabel(day)+' · sin rechazos','wallet')}
    ${card('Costo de atención',money(sum(amounts,'cost'),code),'Horas del mes × tarifa','headphones')}
    ${card('Retención del mes',ratio(kept,initial.length),kept+' de '+initial.length+' al inicio · ambas monedas','repeat-2')}
    </div><div class="lab-row lab-stats">
      <span>Activación · <b>${converted} de ${started.length} (${ratio(converted,started.length)})</b></span>
      <span>En mora · <b>${records.filter(r=>r.state==='late').length}</b></span>
      <span>Bajas del mes · <b>${records.reduce((s,r)=>s+(r.cancellations||0),0)}</b></span>
      <details><summary>Cómo se calcula</summary><p>MRR suma cuotas mensuales vigentes al cierre de la fecha elegida. Una cuota vencida deja de sumar hasta que se renueva. Los cobros y los costos se acumulan desde el día 1 en la moneda elegida.</p>
      <p>Retención cuenta las cuentas de pago que empezaron el mes y siguen vigentes en el mismo contrato. Activación mide cuántas empresas contrataron en su última prueba, aunque después hayan pedido la baja. Los conteos incluyen ambas monedas. Una raya indica que falta una base de cálculo.</p></details>
    </div>`;
}

export function chooser(records,selected,esc){
  return `<label>Empresas externas<input type="search" data-lookup autocomplete="off" placeholder="Buscar empresa"></label>
    <label class="lab-todo"><input type="checkbox" data-todo>Solo pendientes</label>
    <div class="lab-list">${records.map(({account:a,state,terms},i)=>`<button type="button" data-company="${i}" aria-pressed="${selected===i}">
    <b>${esc(a.name)}</b>${badge(state)}<small>${terms?money(terms.fee,terms.currency)+' / mes':Number(a.users)+(a.users===1?' usuario activo':' usuarios activos')}</small></button>`).join('')}</div>
    <p hidden data-no-results>Sin coincidencias. Revisá la búsqueda y el filtro.</p>`;
}

export function nextAction(state){
  return ({none:'trial',closed:'trial',trial:'activate',expired:'activate',due:'renew',late:'retry'})[state];
}

export function actionPanel(r,plans,esc){
  const {account:a,state,terms:t,locked,latest}=r;
  const main=nextAction(state),open=t&&state!=='closed';
  const button=(op,style='secondary')=>`<button type="button" class="btn btn-${style}" data-op="${op}">${actions[op]}</button>`;
  const conflict=open&&!a.modules.every(k=>plans[t.plan][1].includes(k));
  const over=open&&a.users>t.seats;
  const items=a.modules.map(k=>modules[k]?.title).filter(Boolean);
  const message=locked?(a.status==='archived'?'Empresa archivada. Solo lectura.':'Hay actividad posterior. Para registrar cambios, avanzá hasta el '+dateLabel(latest)+'.'):
    over||conflict?'El cupo o los módulos actuales exceden la propuesta. Revisá la cuenta antes de contratar o renovar.':
    ({expired:'La prueba terminó. Podés contratar desde esta fecha.',active:'Para ensayar la renovación, avanzá al próximo vencimiento.',
      late:'El intento falló. La recuperación inicia un nuevo mes en la fecha de pago.',closed:'La baja conserva el historial. Una nueva prueba usa la misma moneda.'})[state];
  return `<div class="lab-row"><h3 tabindex="-1" data-account-title>${esc(a.name)}</h3>${badge(state)}</div>
    <p class="lab-context">Cuenta actual · ${esc(plans[a.plan]?.[0]||'Piloto')} · ${Number(a.users)} ${a.users===1?'usuario':'usuarios'} · ${items.join(' · ')||'Gestión'}</p>
    ${t?`<dl class="lab-terms"><div><dt>Plan simulado</dt><dd>${plans[t.plan][0]}</dd></div>
      <div><dt>Cuota mensual</dt><dd>${money(t.fee,t.currency)}</dd></div>
      <div><dt>Usuarios / cupo</dt><dd>${a.users} / ${t.seats}</dd></div>
      <div><dt>${state==='closed'?'Baja':t.activated?'Renovación':'Fin de prueba'}</dt><dd>${dateLabel(t.closed||t.due)}</dd></div></dl>`:''}
    ${message?`<p class="lab-context">${message}</p>`:''}
    <div class="lab-actions">${locked?latest&&a.status!=='archived'?`<button type="button" class="btn btn-secondary" data-jump="${latest}">Ir al último cambio</button>`:'':
    (main&&!conflict&&!over?button(main,'primary'):'')+
    (['due','late'].includes(state)?button('fail'):'')+
    (open?button('support')+button('cancel'):'')+
    (open&&['trial','active'].includes(state)?`<button type="button" class="btn btn-secondary" data-jump="${t.due}">Ir al vencimiento</button>`:'')}</div>
    <div data-form></div>
    ${t?`<div class="lab-row lab-history"><h4>Movimientos hasta la fecha</h4>
      <button type="button" class="btn btn-secondary" data-export>${icon('download')} Exportar ensayo</button></div><div data-history-list></div>`:''}`;
}

export function actionForm(op,r,plans,day){
  const {account:a,terms:t}=r;
  const field=(label,name,value,max,step=1)=>`<label>${label}<input name="${name}" type="number" min="${step}" max="${max}" step="${step}" required value="${value}" placeholder="${step===1?'1':'0,00'}"></label>`;
  const confirm=text=>`<label class="lab-check"><input type="checkbox" name="confirm" required>${text}</label>`;
  let body;
  if(op==='trial'){
    const choices=Object.entries(plans).filter(([key])=>key!=='pilot');
    const matches=keys=>a.modules.every(k=>keys.includes(k));
    const preferred=a.plan!=='pilot'&&plans[a.plan]&&matches(plans[a.plan][1])?a.plan:choices.find(([,v])=>matches(v[1]))[0];
    body=`<fieldset class="lab-plans"><legend>Plan de prueba</legend>
      ${choices.map(([key,[label,keys]])=>`<label><input type="radio" name="plan" value="${key}" ${preferred===key?'checked':''} ${matches(keys)?'':'disabled'}>
        <span>${icon(planIcons[key])}<b>${label}</b><small>${matches(keys)?planNotes[key]:'No cubre la operación'}</small></span></label>`).join('')}</fieldset>
      <div class="lab-grid">${field('Cuota mensual','fee','',999999999.99,0.01)}
      ${t?`<label>Moneda<input name="currency" readonly value="${t.currency}"></label>`:`<label>Moneda<select name="currency"><option>ARS</option><option>USD</option></select></label>`}
      ${field('Cupo de usuarios','seats',Math.max(1,Number(a.users)),100000)}
      ${field('Días de prueba','days',14,90)}</div>
      <p>El precio es de referencia. El cupo incluye propietarios y debe cubrir a todos los usuarios activos. La prueba no se renueva sola.</p>`;
  }else if(op==='support'){
    body=`<div class="lab-grid">${field('Minutos de atención','minutes',30,1440)}${field('Costo por hora · '+t.currency,'hourly','',999999999.99,0.01)}</div>
      <output aria-live="polite"></output>`;
  }else if(paid(op)){
    body=confirm('Confirmo simular un cobro de '+money(t.fee,t.currency)+' por un mes del plan '+plans[t.plan][0]+'.');
  }else if(op==='cancel'){
    body=confirm('Confirmo la baja inmediata de esta simulación. Se preservan los movimientos y el acceso real de la empresa.');
  }else body='<p>El intento quedará en mora sin sumar un ingreso. Después podés reintentar el pago.</p>';
  return `<form class="lab-form"><h4>${actions[op]} · ${dateLabel(day)}</h4>${body}
    <div class="lab-actions"><button type="submit" class="btn btn-primary">${paid(op)?'Confirmar cobro simulado':op==='cancel'?'Confirmar baja simulada':actions[op]}</button>
    <button type="button" class="btn btn-secondary" data-dismiss>Volver</button></div></form>`;
}

export function historyRows(rows,plans){
  return rows.map(({day,action,snapshot:t,details:d,revision})=>{
    const detail=action==='support'?d.input.minutes+' min · '+money(d.cost,t.currency):
      paid(action)?money(d.amount,t.currency):action==='trial'?plans[t.plan][0]+' · '+d.input.days+' días':action==='fail'?'Sin cobro':'Cierre';
    return `<div class="lab-event"><small>#${revision} · ${dateLabel(day)}</small><b>${events[action]}</b><span>${detail}</span></div>`;
  }).join('');
}

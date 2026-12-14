import {serviceRules} from './service-rules.js?v=20261214z';

export function projectLoad(app,project,person){
  const org=app.activeOrganization,limit=serviceRules(org).capacity*60;
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:org.timezone||'America/Argentina/Buenos_Aires'});
  const today=fmt.format(new Date());
  const until=new Date(Date.parse(today)+6*86400000).toISOString().slice(0,10);
  const byOwner=new Map();
  const duration=n=>Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');
  const open=app.data.tasks.filter(t=>t.organization_id===org.id&&!['completada','cancelada'].includes(t.status));
  const planned=open.filter(t=>t.due_at&&Number.isFinite(Date.parse(t.due_at))&&
    fmt.format(new Date(t.due_at))>=today&&fmt.format(new Date(t.due_at))<=until);
  for(const t of planned){
    const id=t.assigned_to||'';
    const row=byOwner.get(id)||{minutes:0,here:0,count:0,missing:0};
    const n=Number(t.estimated_minutes)||0;
    row.minutes+=n;
    if(t.project_id===project.id){
      row.count++;
      row.here+=n;
      if(!n)row.missing++;
    }
    byOwner.set(id,row);
  }
  const rows=Array.from(byOwner).filter(([,row])=>row.count).sort(([,a],[,b])=>b.minutes-a.minutes);
  const unscheduled=open.filter(t=>t.project_id===project.id&&!t.due_at).length;
  return `<section class="work-load"><header><div><h3>Carga semanal</h3>
    <p>${today.split('-').reverse().join('/')} al ${until.split('-').reverse().join('/')} · Referencia de ${duration(limit)} por persona</p></div>
    <span>${unscheduled} sin fecha en el proyecto</span></header>
    <p>Cuenta las estimaciones de tareas abiertas que vencen en estos siete días. El total incluye otras tareas visibles de la empresa. No descuenta ausencias ni horas ya trabajadas.</p>
    ${rows.map(([id,r])=>`<article><div><strong>${id?person(id):'Sin responsable'}</strong>
      <small>${r.count} en el proyecto · ${duration(r.here)} · ${r.missing} sin estimación</small></div>
      <div><span>Total · ${duration(r.minutes)}</span>
        ${id?`<progress aria-label="Carga semanal de ${person(id)}" max="${limit}" value="${Math.min(r.minutes,limit)}"></progress>`:''}</div>
        <strong class="${!id||r.minutes>limit?'ps-late':''}">${!id?'Asignar responsable':r.minutes>limit?duration(r.minutes-limit)+' sobre la referencia':duration(limit-r.minutes)+' hasta la referencia'}</strong></article>`).join('')||
        '<p>No hay tareas abiertas de este proyecto que venzan en los próximos siete días.</p>'}
    <button class="btn btn-secondary" data-section="tasks">Revisar las tareas</button>
  </section>`;
}

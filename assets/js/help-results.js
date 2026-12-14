const byId=id=>document.getElementById(id);
const views={tasks:'tasks',clients:'clients',follow:'followups',quotes:'budgets',stock:'operations',agenda:'operations',orders:'operations'};

function describe(key,r){
  if(key==='tasks')return [r.title,r.status==='en_progreso'?'En progreso':'Pendiente','taskOpen','Detalle'];
  if(key==='clients')return [r.business_name,r.city||'Cliente activo','clientOpen','Ficha 360°'];
  if(key==='follow')return [r.business_name,[r.next_followup,r.next_action].filter(Boolean).join(' · '),'open','Oportunidad'];
  if(key==='quotes')return [r.project_name||r.title,r.document_code,'quotePdf','Descargar PDF'];
  if(key==='stock')return [r.name,[r.sku,r.lot,r.units+' u. · Mínimo '+r.minimum].filter(Boolean).join(' · '),'product','Ver lote'];
  return [r.title,[r.resource,r.starts_at?.slice(0,10)].filter(Boolean).join(' · '),'job','Ver registro'];
}

// Only a fixed question key can travel in the URL. Recompute results in the current workspace.
export function setupResults(app){
  const root=byId('helpResults'),initial=new URL(location.href).searchParams.get('consulta');
  let key=Object.hasOwn(views,initial)?initial:'',origin='',limit=6,focus=false,entered=false;
  function route(value){
    const url=new URL(location.href);
    if(value)url.searchParams.set('consulta',value);else url.searchParams.delete('consulta');
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  }
  function clear(){
    root.hidden=true;root.replaceChildren();
    if(key)route('');
    key=origin='';focus=false;limit=6;
  }
  function show(question,context){
    key=question.key;origin=context;limit=6;focus=true;entered=true;
    route(key);
    if(app.activeView!==question.view)app.setView(question.view);
  }
  function render(context,topics,operation,ready){
    if(!key)return;
    if(!entered&&!operation&&app.activeView!==views[key])return;
    entered=true;
    if(!context||app.activeView!==views[key]||origin&&origin!==context)return clear();
    if(views[key]==='operations'&&operation?.key!==key)return clear();
    origin=context;
    root.hidden=true;root.replaceChildren();
    if(!ready)return;
    const q=topics.find(item=>item.key===key&&item.view===app.activeView);
    if(!q){
      if(views[key]==='operations'&&!operation?.jobs&&!operation?.items)return;
      return clear();
    }
    const rows=q.records();
    const header=document.createElement('header'),title=document.createElement('h3');
    title.textContent=q.title+' · '+rows.length;
    title.tabIndex=-1;
    const exit=document.createElement('button');
    exit.type='button';exit.textContent='Cerrar resultados';
    exit.onclick=()=>{clear();byId('helpOpen').focus()};
    header.append(title,exit);root.append(header);
    if(!rows.length)root.append('No hay registros para esta consulta.');
    for(const row of rows.slice(0,limit)){
      const [name,description,attr,label]=describe(key,row);
      const li=document.createElement('article'),text=document.createElement('div');
      const strong=document.createElement('strong'),info=document.createElement('small');
      strong.textContent=name||q.source;info.textContent=description||'';
      text.append(strong,info);li.append(text);
      if(row.id){
        const action=document.createElement('button');
        action.type='button';action.textContent=label;
        if(attr==='product'||attr==='job')action.onclick=()=>{
          const el=byId('operationsView').querySelector('[data-'+attr+'="'+CSS.escape(row.id)+'"]');
          if(!el||el.hidden){info.textContent='Revisá los filtros del módulo para ver este registro.';return}
          el.tabIndex=-1;el.focus();el.scrollIntoView({block:'center'});
        };
        else action.dataset[attr]=row.id;
        li.append(action);
      }
      root.append(li);
    }
    if(rows.length>limit){
      const more=document.createElement('button');
      more.type='button';more.textContent='Mostrar más';
      more.onclick=()=>{const prior=limit;limit+=10;render(context,topics,operation,ready);
        root.querySelectorAll('article button')[prior]?.focus()};
      root.append(more);
    }
    root.hidden=false;
    if(focus){focus=false;title.focus();root.scrollIntoView({block:'nearest'})}
  }
  return {show,render,clear,hide(){root.hidden=true;root.replaceChildren()}};
}

export function guideAccess(app,key,guide){
  const checks={
    team:['team.manage','Administrar equipo'],tasks:['tasks.write','Editar tareas'],crm:['crm.write','Editar oportunidades'],
    pipeline:['crm.write','Actualizar el pipeline'],follow:['crm.write','Registrar seguimientos'],clients:['clients.write','Editar clientes'],
    hr:['employees.write','Modificar fichas'],projects:['projects.write','Editar proyectos'],quotes:['quotes.write','Crear presupuestos'],
    stock:['stock.write','Registrar movimientos'],agenda:['agenda.write','Modificar turnos'],orders:['orders.write','Actualizar órdenes'],
    sales:['sales.write','Registrar ventas'],billing:['billing.write','Administrar comprobantes'],docs:['documents.write','Editar documentos'],
    buy:['purchases.write','Gestionar compras'],settings:['organization.manage','Editar la empresa']
  };
  const info=document.createElement('p'),profile=app.data.industry;
  const revision=Number(profile.revision||0);
  const stamp='Guía 8.2.2 · '+app.activeOrganization.name+' · Configuración '+revision;
  const entry=checks[key];
  let hint='';
  if(entry&&!app.hasPermission(entry[0]))hint='Tu rol no incluye «'+entry[1]+'». Pedí ese permiso al propietario en Equipo.';
  else if(key==='team'&&app.currentMembership.role!=='owner')hint='Solo un propietario de la empresa puede preparar cuentas nuevas.';
  if(key==='hr'&&!app.hasPermission('employees.records'))hint+=' Para ver legajos se requiere el permiso de legajos y asistencia.';
  info.className='guide-access';info.textContent=[stamp,hint.trim()].filter(Boolean).join(' · ');
  guide.append(info);
}

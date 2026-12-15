import {workflow,showWorkflow} from './workflow-guide.js?v=20261214zd';
import {catalog,available,matches} from './insight-data.js?v=20261214v';
import {mountInsight} from './insights.js?v=20261214v';
import {setupResults,guideAccess} from './help-results.js?v=20261214n';
import {allowed} from './industries.js';
import {setupLauncher} from './launcher.js?v=20261214x';
import {viewAllowed} from './module-store.js?v=20261214k';

const keys={prospects:'crm',followups:'follow',budgets:'quotes',communications:'mail',documents:'docs',
  purchases:'buy',employees:'hr',platform:'admin'};
const byId=id=>document.getElementById(id);
const scope=app=>{
  const org=app.activeOrganization?.id, user=app.currentUser?.id, member=app.currentMembership;
  return org&&user&&member?.active&&member.user_id===user&&member.organization_id===org&&
    app.data.industry?.organization_id===org?[org,user,member.role,app.data.industry.revision].join('/'):'';
};

// A question reads one known collection. Never interpret input as code, a column name or a query.
export function questions(app,operation,today){
  if(!scope(app))return [];
  const org=app.activeOrganization.id,user=app.currentUser.id;
  const result=[];
  function add(key,title,view,source,rows,match){
    if(!Array.isArray(rows)||!viewAllowed(app,view))return;
    const records=()=>rows.filter(r=>r.organization_id===org&&match(r));
    result.push({key,title,view,source,records,count:()=>records().length});
  }
  const op=operation?.key;
  if(op==='stock'&&allowed(app,op))
    add('stock','¿Cuántos lotes llegaron al mínimo de stock?','operations','Inventario',operation.items,r=>r.units<=r.minimum);
  if(op==='agenda'&&allowed(app,op))
    add('agenda','¿Cuántos turnos esperan confirmación?','operations','Agenda',operation.jobs,r=>r.kind===op&&!r.blocked&&r.status==='new');
  if(op==='orders'&&allowed(app,op))
    add('orders','¿Cuántas órdenes están listas para entregar?','operations','Órdenes',operation.jobs,r=>r.kind===op&&r.status==='ready');
  add('tasks','¿Cuántas tareas tengo pendientes?','tasks','Tareas',app.data.tasks,
    r=>r.assigned_to===user&&['pendiente','en_progreso'].includes(r.status));
  add('follow','¿Cuántos seguimientos míos están vencidos?','followups','Seguimientos',app.data.prospects,
    r=>r.owner_id===user&&r.next_followup&&r.next_followup<today&&app.stageType(r.status)==='open');
  add('quotes','¿Cuántos presupuestos enviados esperan respuesta?','budgets','Presupuestos',app.data.proposals,
    r=>r.status==='enviada');
  if(app.hasPermission('clients.view'))add('clients','¿Cuántos clientes activos hay?','clients','Clientes',app.data.clients,r=>r.status==='active'&&!r.merged_into_id);
  return result.sort((a,b)=>Number(b.view===app.activeView)-Number(a.view===app.activeView));
}

export function setupHelp(app,canOpen,today){
  const strip=byId('helpStrip'),guide=byId('moduleGuide'),toggle=byId('guideToggle');
  const dialog=byId('helpDialog'),search=byId('helpQuery'),list=byId('helpTopics'),answer=byId('helpAnswer');
  let stamp='',operation=null,ready=app.mode==='demo',current='';
  const panel=byId('insightPanel');
  let stopReport,stopAnswer;
  function clearReport(){
    stopReport?.();stopReport=null;panel.replaceChildren();
  }
  function clearAnswer(){
    stopAnswer?.();stopAnswer=null;answer.replaceChildren();
  }
  const results=setupResults(app);
  const topicsForView=()=>ready||app.mode==='demo'?questions(app,app.activeView==='operations'?operation:null,today()):[];
  const followQuestion=q=>{
    const live=topicsForView().find(t=>t.key===q.key);
    if(!live||!canOpen())return;
    reset();
    if(app.mode!=='demo'){
      current=q.key;dialog.showModal();drawTopics();return;
    }
    results.show(live,scope(app));render();
  };
  const launcher=setupLauncher(app,topicsForView,followQuestion);
  const openGuide=open=>{
    toggle.setAttribute('aria-expanded',String(open));
    guide.hidden=!open;
  };
  const reset=()=>{
    launcher.clear();
    dialog.close();
    search.value='';list.replaceChildren();clearAnswer();current='';
  };
  const render=()=>{
    const profile=app.data.industry;
    const key=app.activeView==='operations'?operation?.key:keys[app.activeView]||app.activeView;
    const context=scope(app);
    if(!context||!key||!canOpen()||!viewAllowed(app,app.activeView)){
      reset();clearReport();strip.hidden=true;guide.replaceChildren();results.hide();stamp='';return;
    }
    const next=context+'/'+key;
    if(stamp!==next){
      reset();clearReport();openGuide(false);stamp=next;
    }
    if(key==='reports'&&!stopReport){
      if(ready||app.mode==='demo')stopReport=mountInsight(app,panel,()=>scope(app)===context&&app.activeView==='reports'&&canOpen());
      else{
        byId('commercialReports').hidden=true;
        panel.textContent='Falta sincronizar el espacio. Actualizá para consultar los informes.';
      }
    }
    const stages=key==='pipeline'?app.pipelineStages():[];
    const flow=workflow(key,profile,stages);
    strip.hidden=!flow.steps.length;
    byId('guideName').textContent=({agenda:'Agenda',orders:'Órdenes',sales:'Ventas',stock:'Inventario',pos:'Punto de venta'})[key]||byId('viewTitle').textContent;
    showWorkflow(guide,flow,flow.sector||app.activeOrganization.name);
    guideAccess(app,key,guide);
    results.render(context,topicsForView(),operation,ready||app.mode==='demo');
    if(key==='billing'){
      for(const [sub,label] of [['plans','Abonos'],['cash','Tesorería']]){
        const more=document.createElement('details'),summary=document.createElement('summary'),box=document.createElement('div');
        more.className='sc-mini-guide';summary.textContent=label;
        more.append(summary,box);guide.append(more);
        showWorkflow(box,workflow(sub,profile),label);
      }
    }
    if(dialog.open)drawTopics();
    launcher.refresh();
  };
  function drawTopics(){
    list.replaceChildren();clearAnswer();
    if(!ready&&app.mode!=='demo'){
      list.textContent='Esperá a que termine la sincronización. Si hay advertencias, recargá la página.';
      return;
    }
    const topics=Object.entries(catalog).filter(([key,q])=>available(app,key,'help')&&matches(q,search.value))
      .map(([key,q])=>({...q,key})).sort((a,b)=>Number(b.view===app.activeView)-Number(a.view===app.activeView));
    if(!topics.length)list.textContent='Sin coincidencias entre tus consultas disponibles. Probá con otro término o abrí la guía.';
    for(const q of topics){
      const button=document.createElement('button');
      button.type='button';button.dataset.question=q.key;button.textContent=q.title;
      button.setAttribute('aria-pressed',String(q.key===current));
      button.onclick=()=>{
        current=q.key;drawTopics();
        list.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
        answer.scrollIntoView({block:'nearest'});
      };
      list.append(button);
      if(current===q.key){
        const context=scope(app);
        const local=app.mode==='demo'&&topicsForView().find(item=>item.key===q.key);
        if(!local||q.view==='operations'){
          stopAnswer=mountInsight(app,answer,()=>scope(app)===context&&current===q.key&&dialog.open&&canOpen(),q.key,reset);
          continue;
        }
        const summary=document.createElement('strong'),go=document.createElement('button');
        summary.textContent='Resultado · '+local.count();
        go.type='button';go.textContent='Ver resultados de '+q.source+' →';
        go.onclick=()=>followQuestion(q);
        answer.append(summary,document.createTextNode('Fuente · '+q.source+' de '+app.activeOrganization.name+' · Registros cargados en esta vista de la empresa.'),go);
      }
    }
  }
  toggle.onclick=()=>openGuide(guide.hidden);
  byId('helpOpen').onclick=()=>{
    render();
    if(strip.hidden)return;
    byId('helpScope').textContent=app.activeOrganization.name+' · '+(app.mode==='demo'?'Datos de prueba':'Solo lectura');
    dialog.showModal();drawTopics();search.focus();
  };
  byId('helpGuide').onclick=()=>{reset();openGuide(true);toggle.focus()};
  byId('helpClose').onclick=reset;
  dialog.addEventListener('cancel',reset);
  search.oninput=()=>{current='';drawTopics()};
  search.onkeydown=e=>{
    if(e.key==='Enter'&&list.children.length===1){e.preventDefault();list.firstElementChild.click()}
  };
  window.addEventListener('sc:workspace',event=>{
    if(event.detail?.type==='data')clearReport();
    if(app.activeView!=='operations')operation=null;
    render();
  });
  return {
    loadPreferences:launcher.load,startingView:launcher.startingView,startGrid:launcher.startGrid,
    operation(key,rows={}){
      if(app.activeView!=='operations')return;
      operation={key,...rows};render();
    },
    sync(ok){ready=ok;if(!ok){clearReport();reset();results.hide();byId('commercialReports').hidden=true}},
    clear(){clearReport();results.clear();ready=false;operation=null;stamp='';strip.hidden=true;guide.replaceChildren();reset()}
  };
}

import {taskControls} from './task-controls.js?v=20261214y';
import {accountsAt,dashboard,chooser,actionPanel,actionForm,historyRows,money,paid} from './saas-views.js?v=20261215a';

const norm=text=>text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const validDate=day=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&day>='2000-01-01'&&day<='2100-12-31';
const download=(account,day,events)=>{
  const doc={simulation:true,company:account.name,through:day,events};
  const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
  const a=document.createElement('a');
  a.download='SC-ensayo-'+account.id+'-'+day+'.json';
  a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export function setupSimulation(app,root,clients,plans,today){
  const real=root.querySelector('.sc-platform'),lab=root.querySelector('[data-saas]');
  const tabs=[...root.querySelectorAll('[data-mode-sc]')];
  const org=app.activeOrganization.id;
  const authorized=()=>root.isConnected&&lab.isConnected&&app.canOperatePlatform()&&app.activeOrganization.id===org;
  const get=selector=>lab.querySelector(selector);
  const esc=app.format.esc;
  let records=[],selected=0,unit='ARS',day=today,request=0,view=0,busy=false;
  const icons=()=>window.lucide?.createIcons();
  const status=text=>{get('[role=status]').textContent=text};
  lab.innerHTML=`<div class="lab-row lab-heading">
    <div><h2>Simulación comercial</h2><p>Solo SC Admin. Los cambios quedan en este ensayo. No se hacen cargos ni se modifican accesos reales.</p></div>
    <label>Fecha del ensayo<input type="date" required value="${day}" min="2000-01-01" max="2100-12-31" data-day></label>
    <button class="btn btn-secondary" type="button" data-sync>Actualizar ensayo</button>
    </div><p role="status" aria-live="polite"></p>
    <div data-overview></div><div class="lab-layout"><aside data-directory></aside><div data-detail></div><p hidden data-prompt>Elegí una empresa de la lista para ver su simulación.</p></div>`;
  const date=get('[data-day]'),directory=get('[data-directory]'),detail=get('[data-detail]'),overview=get('[data-overview]');
  const canShow=()=>authorized()&&!lab.hidden;
  function lock(value){
    busy=value;lab.inert=value;
    for(const tab of tabs)tab.disabled=value;
  }
  function switchPanel(simulate){
    if(!authorized()||busy)return;
    real.hidden=simulate;lab.hidden=!simulate;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(simulate))));
    if(simulate)load();
    else{request++;view++;detail.replaceChildren();overview.replaceChildren();directory.replaceChildren()}
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>switchPanel(i===1));
  const paintMetrics=()=>{overview.innerHTML=dashboard(records,day,unit);icons()};
  async function load(message=''){
    if(!canShow()||busy)return;
    const ticket=++request;view++;
    records=[];get('[data-prompt]').hidden=true;overview.replaceChildren();directory.replaceChildren();detail.replaceChildren();
    if(!validDate(date.value)){status('Elegí una fecha válida entre 2000 y 2100.');return}
    day=date.value;status('Consultando el ensayo…');
    try{
      const {data,error}=await app.supabase.rpc('sc_saas_summary',{as_of:day});
      if(!canShow()||ticket!==request)return;
      if(error||!Array.isArray(data))throw Error();
      records=accountsAt(clients,data,day);
      if(!records.length){status('Todavía no hay empresas externas para simular. SC queda fuera de los indicadores.');return}
      paintMetrics();
      directory.innerHTML=chooser(records,selected,esc);
      status(message);selectAccount(selected,false);
    }catch{
      if(canShow()&&ticket===request)status('No se pudo abrir la simulación. Revisá el acceso de SC Admin y la migración comercial. Usá Actualizar ensayo para reintentar.');
    }
  }
  date.onchange=()=>load();
  get('[data-sync]').onclick=()=>load();
  directory.oninput=()=>{
    const needle=norm(get('[data-lookup]').value),pending=get('[data-todo]').checked;
    let hits=0;
    for(const button of directory.querySelectorAll('[data-company]')){
      const row=records[button.dataset.company];
      button.hidden=!norm(row.account.name).includes(needle)||(pending&&!['expired','due','late'].includes(row.state));
      if(!button.hidden)hits++;
    }
    get('[data-no-results]').hidden=hits>0;
    detail.hidden=get('[data-company][aria-pressed=true]').hidden;
    get('[data-prompt]').hidden=!detail.hidden;
  };
  async function history(record,token,all=false){
    const holder=get('[data-history-list]');
    if(!all)holder.textContent='Consultando movimientos…';
    const events=[];
    let cursor=record.revision+1;
    do{
      const {data,error}=await app.supabase.rpc('sc_saas_history',{target:record.account.id,before_rev:cursor});
      if(!canShow()||token!==view)return;
      if(error||!Array.isArray(data)||data.length===0||data.length>50||data.some((e,i)=>e.revision!==cursor-1-i))throw Error();
      events.push(...data);cursor=data.at(-1).revision;
    }while(all&&cursor>1);
    if(all){
      download(record.account,day,events);
      status('Ensayo exportado en JSON. Contiene solo los movimientos simulados de esta empresa.');
    }else{
      holder.innerHTML=historyRows(events,plans)+(cursor>1?'<p>Últimos 50 movimientos. Exportá el ensayo para ver todos.</p>':'');
    }
  }
  function selectAccount(i,focus=true){
    const token=++view;
    selected=i;
    detail.hidden=false;get('[data-prompt]').hidden=true;
    for(const btn of directory.querySelectorAll('[data-company]'))btn.setAttribute('aria-pressed',String(Number(btn.dataset.company)===i));
    const record=records[i];
    detail.innerHTML=actionPanel(record,plans,esc);icons();
    if(focus){status('');get('[data-account-title]').focus()}
    if(record.terms)history(record,token).catch(()=>{
      if(canShow()&&token===view)get('[data-history-list]').textContent='No se pudo consultar el historial. Volvé a seleccionar la empresa.';
    });
  }
  function edit(op,button){
    const row=records[selected],box=get('[data-form]');
    box.innerHTML=actionForm(op,row,plans,day);
    const form=box.querySelector('form');
    button.parentElement.hidden=true;
    form.querySelector('[data-dismiss]').onclick=()=>{
      box.replaceChildren();button.parentElement.hidden=false;button.focus();status('');
    };
    if(op==='trial')form.elements.seats.min=Math.max(1,row.account.users);
    taskControls(form);icons();
    form.querySelector('input:not(:disabled):not([type=radio]),button[type=submit]')?.focus();
    if(op==='support')form.oninput=()=>{
      const {minutes,hourly}=form.elements;
      form.querySelector('output').textContent=form.checkValidity()?'Costo simulado · '+money(minutes.value*hourly.value/60,row.terms.currency):'';
    };
    let pending;
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!canShow()||busy||detail.hidden||!form.isConnected)return;
      if(date.value!==day){status('Actualizá el ensayo antes de continuar.');return}
      const f=form.elements;
      const params=op==='trial'?{plan:f.plan.value,days:+f.days.value,fee:+f.fee.value,seats:+f.seats.value,currency:f.currency.value}:
        op==='support'?{minutes:+f.minutes.value,hourly:+f.hourly.value}:
        paid(op)?{fee:row.terms.fee,currency:row.terms.currency,confirm:f.confirm.checked}:
        op==='cancel'?{confirm:f.confirm.checked}:{};
      // On a lost response retry with the same id, even for an amount already accepted.
      const key=JSON.stringify(params);
      if(pending?.key!==key)pending={key,id:crypto.randomUUID()};
      lock(true);status('Guardando simulación…');
      let changed=false;
      try{
        const {data,error}=await app.supabase.rpc('sc_saas_apply',{target:row.account.id,expected_revision:row.revision,
          request_id:pending.id,on_day:day,operation:op,params});
        if(!canShow())return;
        if(error?.code==='40001'){
          box.textContent='Otro cambio ya fue registrado. Actualizá el ensayo antes de continuar.';
          status('La versión cambió. Usá Actualizar ensayo.');return;
        }
        if(error?.code==='23514'){
          status('Revisá plan, cupo, fechas y confirmación. El plan debe cubrir todos los módulos actuales.');return;
        }
        if(error?.code==='42501'){status('Ya no tenés acceso a esta cuenta.');return}
        if(error||data!==row.revision+1)throw Error();
        changed=true;
      }catch{
        if(canShow())status('No se confirmó la operación. Reintentá sin cambiar los datos o actualizá para comprobar el historial.');
      }finally{lock(false)}
      if(changed){
        unit=params.currency||row.terms.currency;
        await load('Movimiento simulado registrado.');
        if(canShow())get('[data-account-title]')?.focus();
      }
    };
  }
  lab.onclick=async event=>{
    const button=event.target.closest('button');
    if(!button||!canShow()||busy)return;
    const d=button.dataset,record=records[selected];
    if(d.unit){unit=d.unit;paintMetrics();get('[data-unit="'+unit+'"]').focus()}
    if(d.company!=null)selectAccount(+d.company);
    if(d.op)edit(d.op,button);
    if(d.jump){date.value=d.jump;await load();get('[data-account-title]')?.focus()}
    if(d.export!=null){
      lock(true);status('Preparando historial…');
      try{await history(record,view,true)}catch{if(canShow())status('No se pudo completar la exportación. Volvé a intentar.')}
      finally{lock(false)}
    }
  };
}

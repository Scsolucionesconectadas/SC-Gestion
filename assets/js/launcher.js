import {moduleSign} from './module-sign.js?v=20261214x';
import {navigationPreferences} from './navigation-preferences.js?v=20261214m';
import {baseApps,viewAllowed} from './module-store.js?v=20261214k';
// Links come from the current navigation, including authorized operational shortcuts.
// Rebuild before following a link so a cached favorite cannot reopen a paused module.
const byId=id=>document.getElementById(id);
const fold=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function destinations(){
  const links=[];
  for(const el of document.querySelectorAll('.nav [data-view],.nav .agent-link')){
    if(el.hidden||el.disabled)continue;
    if(el.dataset.view==='operations'){
      const buttons=[...document.querySelectorAll('#industryHome:not([hidden]) [data-module]')];
      if(buttons.length){links.push(...buttons);continue}
    }
    links.push(el);
  }
  return links.map(el=>({el,id:el.dataset.module||el.dataset.view||'agents',
    name:(el.querySelector('span')||el).textContent.trim()}));
}

function homeOptions(){
  return Array.from(document.querySelectorAll('.nav button[data-view]')).filter(el=>!el.hidden&&!el.disabled);
}

function accessHint(app,words){
  const profile=app.data.industry;
  for(const [key,entry] of Object.entries(baseApps)){
    const names=entry.views.map(view=>document.querySelector('.nav [data-view="'+view+'"] span')?.textContent||'');
    if(!words.every(word=>fold([entry.title,...names].join(' ')).includes(word)))continue;
    if(profile?.excluded_modules?.includes(key))return entry.title+' queda fuera del plan de esta empresa. Consultá con el propietario.';
    if(profile?.paused_modules?.includes(key))return entry.title+' está en pausa. Un propietario puede activarlo en la tienda de módulos.';
    if(entry.views.length&&!viewAllowed(app,entry.views[0])){
      const missing=key==='support'?['tasks.view','clients.view']: [entry.permission||key+'.view'];
      const label={'tasks.view':'Ver tareas','clients.view':'Ver clientes','communications.send':'Enviar comunicaciones'};
      const permissions=missing.filter(p=>!app.hasPermission(p)).map(p=>label[p]||'Ver '+entry.title);
      return 'Pedí al propietario que revise en Equipo el permiso «'+permissions.join('» y «')+'».';
    }
  }
  return '';
}

export function setupLauncher(app,dayItems,followQuestion){
  const modal=byId('appLauncher'),grid=byId('appGrid'),search=byId('appFind'),status=byId('appCount');
  const tabs=modal.querySelectorAll('[data-start]');
  const prefs=navigationPreferences(app);
  const home=byId('appHome'),saveStatus=byId('appSaved');
  const gridHome=byId('gridHome');
  const gridKey=()=>['sc.grid.v1',app.mode,app.activeOrganization?.id,app.currentUser?.id].join('.');
  function wantsGrid(){
    try{return localStorage.getItem(gridKey())==='1'}catch{return false}
  }
  gridHome.onchange=()=>{
    if(!modal.open||!current||current!==prefs.current)return;
    try{
      if(gridHome.checked)localStorage.setItem(gridKey(),'1');else localStorage.removeItem(gridKey());
    }catch{gridHome.checked=false;app.notify('No se pudo guardar la preferencia en este equipo.')}
  };
  let view='apps',current;
  function render(){
    if(!current||current!==prefs.current){clear();return}
    const {favorites,busy}=current;
    const byRole={commercial:'pipeline',project_manager:'projects',accounting:'billing',collaborator:'tasks',owner:'dashboard',admin:'dashboard',viewer:'dashboard'};
    const suggested=byRole[app.currentMembership?.role];
    home.replaceChildren(new Option('Predeterminada',''),...homeOptions().map(el=>
      new Option(el.querySelector('span').textContent.trim()+(el.dataset.view===suggested?' · Sugerida para tu rol':''),el.dataset.view)));
    home.value=current.home;
    if(home.selectedIndex<0)home.value='';
    home.disabled=busy;
    gridHome.checked=wantsGrid();
    saveStatus.textContent=current.message;
    const day=view==='today',words=fold(search.value.trim()).split(/ +/);
    const items=day?dayItems().filter(q=>['tasks','follow','quotes','stock','agenda','orders'].includes(q.key)):[];
    const links=destinations().filter(link=>view!=='pins'||favorites.has(link.id));
    grid.replaceChildren();
    grid.classList.toggle('today',day);
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.start===view));
    for(const link of links){
      const question=items.find(q=>q.view===link.id||q.view==='operations'&&q.key===link.id);
      if(day&&!question)continue;
      if(!words.every(w=>fold(link.name+' '+(question?.title||'')).includes(w)))continue;
      const cell=document.createElement('div'),open=document.createElement('button');
      open.type='button';open.dataset.launch=link.id;
      const mark=document.createElement('span');
      mark.className='app-glyph';
      mark.innerHTML=moduleSign(link.id);
      open.append(mark);
      open.append(document.createTextNode(link.name));
      if(question){
        const count=document.createElement('strong');
        count.textContent=String(question.count());
        open.append(document.createTextNode(' · '+question.title),count);
      }
      cell.append(open);
      if(!day){
        const star=document.createElement('button');
        star.type='button';star.disabled=busy;star.dataset.favorite=link.id;
        star.setAttribute('aria-pressed',String(favorites.has(link.id)));
        star.setAttribute('aria-label','Favorito · '+link.name);
        star.textContent=favorites.has(link.id)?'★':'☆';
        cell.append(star);
      }
      grid.append(cell);
    }
    status.textContent=grid.childElementCount?
      (day?'Pendientes según los registros cargados.':grid.childElementCount+' accesos'):
      search.value.trim()?(view==='apps'&&accessHint(app,words)||'Sin coincidencias. Probá otra búsqueda.'):
      day?'Sin indicadores disponibles para esta vista.':'Marcá la estrella de una aplicación para fijarla acá.';
  }
  function clear(){
    modal.close();grid.replaceChildren();search.value='';status.textContent='';
    byId('appCompany').textContent='';
    home.replaceChildren();saveStatus.textContent='';current=null;
  }
  byId('appOpen').onclick=()=>{
    if(byId('helpStrip').hidden)return;
    current=prefs.current;
    if(!current)return;
    view='apps';search.value='';
    byId('appCompany').textContent=app.activeOrganization.name;
    render();modal.showModal();search.focus();
  };
  byId('appClose').onclick=clear;
  modal.addEventListener('cancel',clear);
  for(const tab of tabs)tab.onclick=()=>{view=tab.dataset.start;search.value='';render()};
  search.oninput=render;
  search.onkeydown=e=>{if(e.key==='Enter'&&grid.childElementCount===1)grid.querySelector('[data-launch]').click()};
  async function persist(homeView,stars,id){
    const original=current;
    const saving=prefs.save(homeView,stars);
    if(current.busy){
      home.disabled=true;
      for(const button of grid.querySelectorAll('[data-favorite]'))button.disabled=true;
      saveStatus.textContent=current.message;
    }
    await saving;
    if(!modal.open||!original||current!==original||current!==prefs.current)return;
    const restoreFocus=document.activeElement===document.body||document.activeElement===modal||document.activeElement===home||
      (id&&document.activeElement?.dataset.favorite===id);
    render();
    if(restoreFocus){
      const next=id?grid.querySelector('[data-favorite="'+CSS.escape(id)+'"]')||grid.querySelector('[data-favorite]')||search:home;
      next.focus();
    }
  }
  home.onchange=()=>{
    if(modal.open&&current&&current===prefs.current&&!current.busy)
      persist(home.value,current.favorites);
  };
  grid.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||!modal.open||!current||current!==prefs.current)return;
    const id=button.dataset.launch||button.dataset.favorite;
    const target=destinations().find(link=>link.id===id);
    if(!target){render();return}
    if(button.dataset.launch){
      const question=view==='today'&&dayItems().find(q=>q.view===id||q.view==='operations'&&q.key===id);
      clear();
      if(byId('operationsView').querySelector('[data-cart=filled]')&&app.activeView==='operations'&&
          !confirm('¿Descartar el carrito actual?'))return;
      if(question)followQuestion(question);else target.el.click();
      return;
    }
    if(current.busy)return;
    const next=new Set(current.favorites);
    if(next.has(id))next.delete(id);else next.add(id);
    persist(current.home,next,id);
  };
  return {clear,load:prefs.load,refresh(){if(modal.open)render()},
    startGrid(){if(wantsGrid())byId('appOpen').click()},
    startingView(fallback){
      const preferred=prefs.current?.home;
      return preferred&&homeOptions().some(el=>el.dataset.view===preferred)?preferred:fallback;
    }};
}

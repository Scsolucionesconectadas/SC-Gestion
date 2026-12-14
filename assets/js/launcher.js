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

function loadStars(key){
  try{
    const ids=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(ids))return new Set(ids.filter(id=>typeof id==='string'));
  }catch{/* Storage may be unavailable in private browsing. */}
  return new Set();
}

export function setupLauncher(app,dayItems){
  const modal=byId('appLauncher'),grid=byId('appGrid'),search=byId('appFind'),status=byId('appCount');
  const tabs=modal.querySelectorAll('[data-start]');
  let view='apps',key='',favorites=new Set();
  const preference=()=>['sc.favorites.v1',app.mode,app.activeOrganization?.id,app.currentUser?.id].join('.');
  function render(){
    if(key!==preference()){clear();return}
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
      const icon=link.el.querySelector('svg,i')?.cloneNode(true);
      if(icon){icon.setAttribute('aria-hidden','true');open.append(icon)}
      open.append(document.createTextNode(link.name));
      if(question){
        const count=document.createElement('strong');
        count.textContent=String(question.count());
        open.append(document.createTextNode(' · '+question.title),count);
      }
      cell.append(open);
      if(!day){
        const star=document.createElement('button');
        star.type='button';star.dataset.favorite=link.id;
        star.setAttribute('aria-pressed',String(favorites.has(link.id)));
        star.setAttribute('aria-label','Favorito · '+link.name);
        star.textContent=favorites.has(link.id)?'★':'☆';
        cell.append(star);
      }
      grid.append(cell);
    }
    status.textContent=grid.childElementCount?
      (day?'Pendientes según los registros cargados.':grid.childElementCount+' accesos'):
      search.value?'Sin coincidencias. Probá otra búsqueda.':
      day?'Sin indicadores disponibles para esta vista.':'Marcá la estrella de una aplicación para fijarla acá.';
  }
  function clear(){
    modal.close();grid.replaceChildren();search.value='';status.textContent='';
    byId('appCompany').textContent='';
  }
  byId('appOpen').onclick=()=>{
    if(byId('helpStrip').hidden)return;
    key=preference();favorites=loadStars(key);view='apps';search.value='';
    byId('appCompany').textContent=app.activeOrganization.name;
    render();modal.showModal();search.focus();
  };
  byId('appClose').onclick=clear;
  modal.addEventListener('cancel',clear);
  for(const tab of tabs)tab.onclick=()=>{view=tab.dataset.start;search.value='';render()};
  search.oninput=render;
  search.onkeydown=e=>{if(e.key==='Enter'&&grid.childElementCount===1)grid.querySelector('[data-launch]').click()};
  grid.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||!modal.open||key!==preference())return;
    const id=button.dataset.launch||button.dataset.favorite;
    const target=destinations().find(link=>link.id===id);
    if(!target){render();return}
    if(button.dataset.launch){
      clear();
      if(byId('operationsView').querySelector('[data-cart=filled]')&&app.activeView==='operations'&&
          !confirm('¿Descartar el carrito actual?'))return;
      target.el.click();return;
    }
    if(favorites.has(id))favorites.delete(id);else favorites.add(id);
    let saved=true;
    try{localStorage.setItem(key,JSON.stringify([...favorites]))}catch{saved=false}
    render();
    if(!saved)status.textContent='El navegador no permite guardar los favoritos.';
    (grid.querySelector('[data-favorite="'+id+'"]')||grid.querySelector('[data-favorite]')||search).focus();
  };
  return {clear,refresh(){if(modal.open)render()}};
}

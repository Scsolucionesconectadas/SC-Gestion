// Keep a single form value for validation, defaults and submission.
export function taskControls(form,people=[]){
  for(const control of form.querySelectorAll('select')){
    const label=control.closest('label');
    if(!label||control.disabled||control.multiple||control.required)continue;
    const name=label.firstChild.textContent.trim();
    const group=document.createElement('div');
    group.className='choice-group';
    group.setAttribute('role','group');group.setAttribute('aria-label',name);
    const title=document.createElement('span');
    title.textContent=name;
    const options=[...control.options];
    control.hidden=true;
    label.replaceWith(group);
    group.append(title,control);
    const short=['priority','status'].includes(control.name);
    const box=document.createElement(short?'div':'details');
    box.className=short?'segments':'choice-list';
    group.append(box);
    const sync=()=>{
      if(!short)box.querySelector('summary').textContent=control.selectedOptions[0]?.text||'Elegí una opción';
      for(const b of box.querySelectorAll('[data-index]'))b.setAttribute('aria-pressed',String(control.selectedIndex===Number(b.dataset.index)));
    };
    const close=()=>{box.open=false;box.querySelector('summary').focus()};
    function choose(index){
      if(options[index].disabled)return;
      control.selectedIndex=index;
      control.dispatchEvent(new Event('change',{bubbles:true}));
      if(!short)close();
    }
    if(!short){
      box.innerHTML='<summary></summary><input type="search" placeholder="Buscar…" autocomplete="off"><div class="choice-items"></div><small hidden>Sin coincidencias.</small>';
      const search=box.querySelector('input'),list=box.querySelector('div');
      search.setAttribute('aria-label','Buscar en '+name);
      function filter(){
        const norm=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        const term=norm(search.value.trim());
        for(const b of list.children)b.hidden=!norm(b.dataset.search||b.textContent).includes(term);
        box.querySelector('small').hidden=!!list.querySelector('button:not([hidden])');
      }
      search.oninput=filter;
      box.ontoggle=()=>{if(box.open){search.value='';filter();search.focus()}};
      box.onfocusout=e=>{if(e.relatedTarget&&!box.contains(e.relatedTarget))box.open=false};
      box.onkeydown=e=>{
        if(!box.open)return;
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
        const items=[...list.querySelectorAll('button:not([hidden]):enabled')];
        if(e.target===search&&e.key==='Enter'){e.preventDefault();items[0]?.click();return}
        if(!['ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();
        const index=items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
        (index<0?search:items[index])?.focus();
      };
    }
    options.forEach((opt,i)=>{
      const button=document.createElement('button');
      button.type='button';button.dataset.index=i;button.disabled=opt.disabled;
      button.textContent=short?opt.text.charAt(0).toUpperCase()+opt.text.slice(1):opt.text;
      if(control.name==='assigned_to'){
        const username=people.find(p=>p.id===opt.value)?.username;
        if(username)button.dataset.search=opt.text+' @'+username;
      }
      button.onclick=()=>choose(i);
      (short?box:box.querySelector('.choice-items')).append(button);
    });
    control.onchange=sync;
    form.addEventListener('reset',()=>queueMicrotask(sync));
    sync();queueMicrotask(sync);
  }
}

import {checkFile,demoBlob} from './task-files.js?v=20261214z';

const approved=q=>['aprobada','enviada','aceptada'].includes(q.status);
const clean=value=>String(value||'presupuesto').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,72)||'documento';
const maxBytes=10*1024*1024;

function confirmPackage(app,message,pieces){
  const dialog=document.createElement('dialog');
  dialog.className='work-dialog sales-confirm';
  dialog.setAttribute('aria-labelledby','confirmPackageTitle');
  const {esc}=app.format;
  const demo=app.mode==='demo';
  dialog.innerHTML=`<header><div><span class="eyebrow">${demo?'Simulación local':'Correo al cliente'}</span>
    <h2 id="confirmPackageTitle">Revisá antes de enviar</h2></div></header>
    <div class="work-body"><small>Destinatarios</small><p>${esc(message.to_addresses.join(', '))}</p>
      <strong>${esc(message.subject)}</strong><p class="sales-text">${esc(message.text_body)}</p>
      <small>Archivos para el cliente · ${pieces.length}</small>
      <ul>${pieces.map(({file,name})=>`<li>${esc(name)} · ${Math.ceil(file.size/1024)} KB</li>`).join('')}</ul>
      <p>El envío queda registrado en Comunicaciones. El estado comercial del presupuesto se actualiza por separado.</p>
      <form method="dialog" class="work-actions">
        <button class="btn btn-secondary" autofocus value="cancel">Volver a editar</button>
        <button class="btn btn-primary" value="send">${demo?'Simular envío':'Confirmar envío'}</button>
      </form></div>`;
  return new Promise(resolve=>{
    const cancel=()=>dialog.close('cancel');
    window.addEventListener('sc:workspace',cancel);
    dialog.onclose=()=>{
      window.removeEventListener('sc:workspace',cancel);
      dialog.remove();resolve(dialog.returnValue==='send');
    };
    document.body.append(dialog);dialog.showModal();
  });
}

export function prepareSalesMail(app,form,quote){
  const org=app.activeOrganization.id,user=app.currentUser.id,id=quote.id;
  const revision=quote.updated_at,version=quote.version||1,state=quote.status;
  const annexes=app.activeOrganization.settings?.quotes?.allow_annexes!==false;
  const esc=app.format.esc;
  const box=document.createElement('section');
  box.className='sales-package full-field';
  const name=clean(quote.document_code)+'-v'+version+'.pdf';
  box.innerHTML=`<strong>${esc(quote.document_code||quote.title)} · Versión ${Number(version)}</strong>
    <p>${approved(quote)?'Elegí qué archivos recibirá el cliente. Las notas de Equipo y archivos quedan fuera del envío.':'Podés escribir un seguimiento. Para adjuntar el PDF, primero aprobá esta versión.'}</p>
    ${approved(quote)?`<label class="sales-check"><input type="checkbox" name="include_quote">Incluir ${esc(name)}</label>
    <div data-annexes hidden>
      <button class="mini-btn" type="button" data-review-pdf>Descargar para revisar</button>
      ${annexes?`<label class="sales-pick">Agregar anexos PDF<input type="file" name="annexes" accept="application/pdf" multiple></label>
        <small>Hasta dos anexos · 10 MB en total, incluido el presupuesto.</small>`:'<small>Esta empresa solo permite el PDF del presupuesto.</small>'}
      <p data-files></p><button class="mini-btn" type="button" hidden data-remove>Quitar anexos</button>
    </div>`:''}<p role="status" aria-live="polite"></p>`;
  form.querySelector('.form-actions').before(box);
  const check=form.elements.include_quote,input=form.elements.annexes;
  const text=box.querySelector('[role=status]'),list=box.querySelector('[data-files]');
  const remove=box.querySelector('[data-remove]');
  const current=()=>{
    const fresh=app.data.proposals.find(q=>q.id===id&&q.organization_id===org);
    return form.isConnected&&!form.closest('[hidden]')&&app.activeOrganization?.id===org&&app.currentUser?.id===user&&
      app.hasPermission('communications.send')&&app.hasPermission('crm.view')&&app.hasPermission('quotes.view')&&
      fresh&&fresh.updated_at===revision&&fresh.status===state&&(fresh.version||1)===version;
  };
  const selected=()=>Array.from(input?.files||[]);
  const original=form.elements.body.value;
  const attached=original.replace(/¿Pudiste revisar la propuesta [^\n]*\? Quedo a disposición para resolver tus dudas\./,
    'Te comparto el presupuesto adjunto. Quedo a disposición para resolver tus dudas.');
  function describe(){
    text.textContent='';
    if([attached,original].includes(form.elements.body.value))form.elements.body.value=check.checked?attached:original;
    box.querySelector('[data-annexes]').hidden=!check.checked;
    if(!check.checked&&input)input.value='';
    const files=selected();
    remove.hidden=!files.length;
    list.textContent=files.length?'Anexos para el cliente · '+files.map(f=>f.name).join(' · '):'Solo el presupuesto';
  }
  if(check){
    check.onchange=describe;
    if(input)input.onchange=describe;
    remove.onclick=()=>{input.value='';describe()};
    box.querySelector('[data-review-pdf]').onclick=async()=>{
      try{
        const {generatePdf}=await import('./quotes.js?v=20261214za');
        if(current())await generatePdf(id);
      }catch{text.textContent='No pudimos generar la vista previa.'}
    };
    describe();
  }
  return async (message,send)=>{
    const fail=reason=>{text.textContent=reason;text.scrollIntoView({block:'nearest'});return false};
    if(!current())return fail('Cambió la versión o el acceso. Cerrá y volvé a abrir el correo.');
    message.quote_version=version;message.quote_updated_at=revision;
    message.attachment_paths=[];
    if(!check?.checked)return true;
    const files=selected();
    if(files.length>2||files.some(f=>f.type!=='application/pdf')||files.reduce((n,f)=>n+f.size,0)>maxBytes)
      return fail('Elegí hasta dos anexos PDF. El paquete completo debe pesar como máximo 10 MB.');
    for(const file of files)if(!await checkFile(file))return fail('Revisá los anexos. Solo se admiten archivos PDF válidos.');
    const {generatePdf}=await import('./quotes.js?v=20261214za');
    if(!current())return false;
    const pdf=await generatePdf(id,true);
    if(!pdf||!current())return fail('Volvé a abrir la versión del presupuesto.');
    const pieces=[{file:pdf,name},...files.map((file,i)=>({file,name:'Anexo-'+(i+1)+'-'+clean(file.name.replace(/\.pdf$/i,''))+'.pdf'}))];
    if(pieces.reduce((n,p)=>n+p.file.size,0)>maxBytes)return fail('El total supera 10 MB. Quitá un anexo y volvé a intentar.');
    if(send&&!await confirmPackage(app,message,pieces))return false;
    message.id=crypto.randomUUID();
    for(const piece of pieces){
      if(!current())return false;
      const path=[org,id,version,user,message.id,piece.name].join('/');
      if(app.mode==='demo')await demoBlob('sales-mail/'+path,piece.file);
      else{
        const {error}=await app.supabase.storage.from('sales-mail').upload(path,piece.file,{contentType:'application/pdf',upsert:false});
        if(error)return fail('No pudimos guardar los PDF. No se envió el correo.');
      }
      message.attachment_paths.push(path);
    }
    return current();
  };
}

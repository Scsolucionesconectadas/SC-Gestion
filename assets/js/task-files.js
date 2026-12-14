import {viewAllowed} from './module-store.js?v=20261214k';

const allowed=['application/pdf','image/png','image/jpeg','image/webp'];
const demoPath='demo-task:';
const bucket='organization-documents';
const bytes=n=>n>=1048576?(n/1048576).toLocaleString('es-AR',{maximumFractionDigits:1})+' MB':Math.ceil(n/1024)+' KB';

// Keep binary examples out of JSON exports and the localStorage quota.
export async function demoBlob(key,file){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('sc-task-examples',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('files',file?'readwrite':'readonly');
      const store=tx.objectStore('files');
      const req=file?store.put(file,key):store.get(key);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}
export async function openDemoFile(org,row){
  if(row.organization_id!==org||row.storage_path!==demoPath+row.id)return false;
  const file=await demoBlob(org+'/'+row.id);
  if(!file)return false;
  download(file,row.title);
  return true;
}
export function download(blob,name){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=name.replace(/[\\/]/g,'_');link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export async function checkFile(file){
  if(!file?.size||file.size>15728640||!allowed.includes(file.type)||file.name.length>180)return false;
  const raw=Array.from(new Uint8Array(await file.slice(0,12).arrayBuffer()));
  if(file.type==='application/pdf')return String.fromCharCode(...raw).startsWith('%PDF-');
  if(file.type==='image/png'&&raw.slice(0,8).join()!=='137,80,78,71,13,10,26,10')return false;
  if(file.type==='image/jpeg'&&(raw[0]!==255||raw[1]!==216))return false;
  if(file.type==='image/webp'&&!/^RIFF....WEBP/s.test(String.fromCharCode(...raw)))return false;
  try{
    const image=await createImageBitmap(file);
    const valid=image.width*image.height<=24000000;
    image.close();return valid;
  }catch{return false}
}

export function mountTaskFiles(root,app,item){
  const org=item.organization_id,user=app.currentUser.id,demo=app.mode==='demo';
  const {esc}=app.format;
  const current=()=>root.isConnected&&!document.getElementById('actionModal').hidden&&
    app.currentUser?.id===user&&org===app.activeOrganization?.id&&viewAllowed(app,'tasks')&&viewAllowed(app,'documents');
  if(!current())return;
  const writable=()=>current()&&app.hasPermission('tasks.write')&&app.hasPermission('documents.write');
  root.innerHTML=`<section class="task-work-section task-files">
    <div class="task-section-head"><h3>Archivos</h3><span data-total></span></div>
    <div data-files></div>
    ${writable()?`<div class="file-tools">
      <label class="btn btn-secondary"><i data-lucide="paperclip"></i>Subir archivo<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" aria-label="Subir archivo"></label>
      <button class="btn btn-secondary" type="button" data-library aria-expanded="false">Vincular de Documentos</button>
    </div>
    <div data-picker hidden><input type="search" aria-label="Buscar en Documentos" placeholder="Buscar por título"><div data-options></div></div>
    <small>PDF, PNG, JPG o WebP de hasta 15 MB. Las imágenes admiten hasta 24 megapíxeles. Los archivos quedan en Documentos y los puede ver quien tenga acceso a esa biblioteca.${demo?' En esta prueba se guardan solo en este navegador.':''}</small>`:''}
    <div role="status" aria-live="polite"></div></section>`;
  const find=selector=>root.querySelector(selector),message=find('[role=status]');
  const files=find('[data-files]'),picker=find('[data-picker]'),input=find('input[type=file]');
  const records=()=>app.data.documents.filter(d=>d.organization_id===org);
  let ids=new Set(),locked=false,ready=false;
  function render(){
    if(!current())return;
    const rows=records().filter(d=>ids.has(d.id));
    find('[data-total]').textContent=String(rows.length);
    files.innerHTML=rows.map(d=>`<div class="attached-file">
      <span><b>${esc(d.title)}</b><small>${esc(d.mime_type?.split('/').pop()?.toUpperCase()||'Registro')}${d.size_bytes?' · '+bytes(d.size_bytes):''}</small></span>
      ${d.storage_path?`<button type="button" class="mini-btn" data-read="${esc(d.id)}">${allowed.slice(1).includes(d.mime_type)?'Ver imagen':'Descargar'}</button>`:''}
      ${writable()?`<button type="button" class="mini-btn" data-unlink="${esc(d.id)}">Desvincular</button>`:''}
    </div>`).join('')||'<p class="task-empty-inline">Sin archivos vinculados.</p>';
    if(picker&&!picker.hidden)search();
  }
  function search(){
    const q=picker.querySelector('input').value.trim().toLowerCase();
    const results=records().filter(d=>!ids.has(d.id)&&d.status!=='archived'&&d.title.toLowerCase().includes(q));
    find('[data-options]').innerHTML=results.slice(0,20).map(d=>
      `<button type="button" data-link="${esc(d.id)}">${esc(d.title)}<small>${d.storage_path?'Archivo':'Registro sin archivo'}</small></button>`).join('')||
      '<p>Sin documentos disponibles para esta búsqueda.</p>';
  }
  async function refresh(){
    const {data,error}=demo?{data:app.data.taskDocuments||[]}:
      await app.supabase.from('task_documents').select('task_id,organization_id,document_id').eq('organization_id',org).eq('task_id',item.id);
    if(!current())return;
    if(error)throw error;
    ids=new Set(data.filter(l=>l.task_id===item.id&&l.organization_id===org).map(l=>l.document_id));
    ready=true;render();
  }
  async function run(job){
    if(locked||!current())return;
    locked=true;message.textContent='Procesando…';
    try{
      const result=await job();
      if(current())message.textContent=result||'';
    }catch{
      if(current())message.textContent=ready?'No se pudo completar la operación. Revisá el archivo y tus permisos antes de reintentar.':'Los vínculos de archivos no están disponibles. Revisá la actualización del servidor.';
    }finally{
      locked=false;
      if(input)input.disabled=!ready;
      if(find('[data-library]'))find('[data-library]').disabled=!ready;
    }
  }
  async function link(id,remove){
    if(!writable()||!ready||!records().some(d=>d.id===id)||remove!==ids.has(id))return;
    if(remove&&!confirm('¿Quitar el vínculo de la tarea? El original seguirá en Documentos.'))return;
    const fields={organization_id:org,task_id:item.id,document_id:id};
    if(demo){
      const links=app.data.taskDocuments||[];
      app.data.taskDocuments=remove?links.filter(l=>!(l.organization_id===org&&l.task_id===item.id&&l.document_id===id)):[...links,fields];
      app.saveDemo();
    }else{
      const query=app.supabase.from('task_documents');
      const {error}=await (remove?query.delete().match(fields):query.insert(fields)).select('document_id').single();
      if(error)throw error;
    }
    if(!current())return;
    picker.hidden=true;find('[data-library]').setAttribute('aria-expanded','false');
    await refresh();
    return remove?'Vínculo quitado. Se conservó el documento.':'Documento vinculado.';
  }
  async function upload(file){
    if(!ready||!writable())return;
    if(!await checkFile(file))return 'Revisá el formato, el tamaño y que el archivo se pueda abrir.';
    if(!writable())return;
    const id=crypto.randomUUID(),path=org+'/task-'+id;
    if(demo){
      await demoBlob(org+'/'+id,file);
      if(!writable())return;
      app.data.documents.unshift({id,organization_id:org,created_by:user,title:file.name,category:'general',status:'draft',
        created_at:new Date().toISOString(),storage_path:demoPath+id,mime_type:file.type,size_bytes:file.size});
      await link(id,false);
    }else{
      const storage=app.supabase.storage.from(bucket);
      const result=await storage.upload(path,file,{contentType:file.type,upsert:false});
      if(result.error)throw result.error;
      if(!writable()){await storage.remove([path]);return}
      const {error,status}=await app.supabase.rpc('attach_task_file',{p_org:org,p_task:item.id,p_file:id,p_title:file.name,p_mime:file.type,p_bytes:file.size});
      if(error){
        if(status>=400&&status<500)await storage.remove([path]);
        throw error;
      }
      if(!current())return;
      await app.reload();
      if(current())await refresh();
    }
    return 'Archivo agregado a la tarea y a Documentos.';
  }
  async function read(button){
    const row=records().find(d=>d.id===button.dataset.read&&ids.has(d.id));
    if(!row||!row.storage_path)return;
    const frame=button.closest('.attached-file');
    if(frame.querySelector('img')){frame.querySelector('img').remove();button.textContent='Ver imagen';return}
    if(!demo&&!row.storage_path.startsWith(org+'/'))throw new Error();
    const blob=demo?await demoBlob(org+'/'+row.id):(await app.supabase.storage.from(bucket).download(row.storage_path)).data;
    if(!current()||!button.isConnected)return;
    if(!blob)return 'El archivo no está disponible en este entorno.';
    if(!allowed.slice(1).includes(row.mime_type)||blob.type!==row.mime_type){download(blob,row.title);return}
    const image=new Image();image.alt=row.title;image.src=URL.createObjectURL(blob);
    try{await image.decode()}finally{URL.revokeObjectURL(image.src)}
    if(current()&&button.isConnected){frame.append(image);button.textContent='Ocultar imagen'}
  }
  if(input){
    input.disabled=true;find('[data-library]').disabled=true;
    input.onchange=()=>{const file=input.files[0];input.value='';if(file)run(()=>upload(file))};
    find('[data-library]').onclick=e=>{
      picker.hidden=!picker.hidden;e.currentTarget.setAttribute('aria-expanded',String(!picker.hidden));
      if(!picker.hidden){search();picker.querySelector('input').focus()}
    };
    picker.querySelector('input').oninput=search;
  }
  root.onclick=e=>{
    const b=e.target.closest('button');
    if(b?.dataset.link)run(()=>link(b.dataset.link,false));
    if(b?.dataset.unlink)run(()=>link(b.dataset.unlink,true));
    if(b?.dataset.read)run(()=>read(b));
  };
  run(refresh);
}

const bucket='staff-portraits';
const validPath=(org,path)=>typeof path==='string'&&path.startsWith(org+'/')&&/^[a-f0-9-]{36}\.jpg$/.test(path.slice(org.length+1));

export async function loadPortraits(app,org,people){
  const urls=new Map();
  if(app.mode==='demo'){
    for(const p of people)if(p.photo_path?.startsWith('data:image/jpeg;base64,'))urls.set(p.id,p.photo_path);
    return urls;
  }
  const withPhoto=people.filter(p=>validPath(org,p.photo_path));
  for(let i=0;i<withPhoto.length;i+=100){
    if(org!==app.activeOrganization?.id||!app.hasPermission('employees.view'))break;
    const paths=withPhoto.slice(i,i+100).map(p=>p.photo_path);
    try{
      const {data}=await app.supabase.storage.from(bucket).createSignedUrls(paths,1800);
      const signed=new Map((data||[]).filter(r=>r.signedUrl).map(r=>[r.path,r.signedUrl]));
      for(const p of withPhoto.slice(i,i+100))if(signed.has(p.photo_path))urls.set(p.id,signed.get(p.photo_path));
    }catch{ /* The directory still works with the linked avatar or initials. */ }
  }
  return urls;
}

async function thumbnail(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024)throw Error('format');
  const image=await createImageBitmap(file);
  try{
    if(!image.width||!image.height||image.width*image.height>25000000)throw Error('size');
    const canvas=document.createElement('canvas'),side=Math.min(image.width,image.height);
    canvas.width=canvas.height=Math.min(320,side);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,canvas.width,canvas.height);
    const thumb=canvas.toDataURL('image/jpeg',0.86);
    if(!thumb.startsWith('data:image/jpeg;base64,')||thumb.length>340000)throw Error('size');
    return thumb;
  }finally{image.close()}
}

export function bindPortrait(form,person,photo,app,linked){
  const preview=form.querySelector('[data-preview]'),input=form.querySelector('[data-photo]');
  const remove=form.querySelector('[data-remove-photo]'),submit=form.querySelector('[type=submit]');
  const error=form.querySelector('[data-image-error]');
  let changed,version=0;
  const refresh=()=>{
    const own=changed===undefined?photo:changed;
    const url=own||app.profileAvatarUrl(linked());
    preview.replaceChildren();
    if(url){
      const img=new Image();img.alt='';img.src=url;preview.append(img);
    }else preview.textContent=app.format.initials(form.elements.full_name.value.trim()||'SC');
    remove.hidden=!(changed===undefined?person?.photo_path:changed);
  };
  input.onchange=async()=>{
    const file=input.files[0];
    if(!file)return;
    const ticket=++version;
    submit.disabled=true;error.textContent='';
    try{
      const url=await thumbnail(file);
      if(version===ticket){changed=url;refresh()}
    }catch{
      if(version===ticket)error.textContent='Usá una imagen JPG, PNG o WebP de hasta 4 MB y 25 megapíxeles.';
    }finally{if(version===ticket){input.value='';submit.disabled=false}}
  };
  remove.onclick=()=>{version++;changed=null;submit.disabled=false;error.textContent='';refresh()};
  form.elements.full_name.addEventListener('input',refresh);
  refresh();
  return {refresh,change:()=>changed};
}

export async function savePortrait(app,org,value){
  if(value===null||app.mode==='demo')return value;
  if(app.activeOrganization?.id!==org||!app.hasPermission('employees.write'))throw Error('access');
  const path=org+'/'+crypto.randomUUID()+'.jpg';
  const bytes=Uint8Array.from(atob(value.split(',')[1]),letter=>letter.charCodeAt(0));
  const {error}=await app.supabase.storage.from(bucket).upload(path,bytes,{contentType:'image/jpeg',upsert:false});
  if(error)throw Error('portrait');
  return path;
}

export async function removePortrait(app,org,path){
  if(app.mode==='demo'||!validPath(org,path)||app.activeOrganization?.id!==org)return;
  try{
    const {error}=await app.supabase.storage.from(bucket).remove([path]);
    if(error)throw error;
  }catch{app.notify('Quedó una foto anterior pendiente de limpieza en el almacenamiento privado.')}
}

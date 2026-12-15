const fallback='#0360BD';
const color=value=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
export const validLogo=value=>typeof value==='string'&&value.length<=190000&&/^data:image\/png;base64,iVBORw0KGgo[a-zA-Z0-9+/]+=*$/.test(value);
const source=org=>validLogo(org.logo_url)?org.logo_url:org.slug==='soluciones-conectadas'?'./assets/img/sc-isotipo-color.webp':'';

// Keep the original color for decorations and darken interactive surfaces for white text.
export function accent(value){
  let rgb=color(value).slice(1).match(/../g).map(v=>parseInt(v,16));
  const light=n=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4;
  while(.2126*light(rgb[0])+.7152*light(rgb[1])+.0722*light(rgb[2])>.18)rgb=rgb.map(n=>Math.floor(n*.94));
  return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('');
}

function showMark(root,org){
  const url=source(org);
  if(!url){
    root.textContent=(org.name||'Empresa').trim().split(/\s+/).filter(w=>w!=='·').slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase();
    return;
  }
  if(root.firstElementChild?.getAttribute('src')===url)return;
  const image=new Image();
  image.alt=org.name||'Empresa';image.src=url;image.className='brand-logo';
  root.replaceChildren(image);
}
export function applyBrand(org){
  if(!org)return;
  document.documentElement.style.setProperty('--identity',color(org.brand_color));
  document.documentElement.style.setProperty('--company',accent(org.brand_color));
  const look=org.settings?.appearance;
  document.documentElement.dataset.surface=['plain','blend'].includes(look?.surface)?look.surface:'classic';
  document.documentElement.style.setProperty('--secondary-ink',color(look?.secondary||'#09aaaf'));
  document.querySelectorAll('.side-logo-box,[data-brand-mark]').forEach(root=>showMark(root,org));
}

async function raster(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||!file.size||file.size>2*1024*1024)
    throw new Error('Elegí un PNG, JPG o WebP de hasta 2 MB.');
  const bitmap=await createImageBitmap(file);
  try{
    if(bitmap.width*bitmap.height>16000000)throw new Error();
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,440/bitmap.width,200/bitmap.height);
    canvas.width=Math.max(1,Math.round(scale*bitmap.width));
    canvas.height=Math.max(1,Math.round(scale*bitmap.height));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/png');
    if(!validLogo(data))throw new Error();
    return data;
  }finally{bitmap.close()}
}

function surfaceToggle(key,label,help){
  return `<label class="surface-toggle"><span><b>${label}</b><small>${help}</small></span>
    <span class="word-switch"><input type="checkbox" name="${key}"><span aria-hidden="true"></span></span></label>`;
}
export function setupIdentity(form,org){
  const box=document.createElement('fieldset');
  box.className='identity-field';
  box.innerHTML=`<legend>Identidad visual</legend>
    <div class="brand-sample"><span></span><b></b><small>Vista previa</small></div>
    <label>Logo de la empresa<input type="file" accept="image/png,image/jpeg,image/webp"></label>
    <small>PNG, JPG o WebP de hasta 2 MB. Se usa en el menú. Elegí dónde más querés mostrarlo.</small>
    <button type="button" class="mini-btn">Quitar logo personalizado</button>
    <small role="status"></small>
    <div class="brand-colors"><label>Color secundario<input type="color" name="secondary" value="#09aaaf"><span></span></label></div>
    <fieldset class="brand-surfaces"><legend>Fondo del menú y las páginas internas</legend>
      <label><input type="radio" name="surface" value="classic"><i></i>Diagonal</label>
      <label><input type="radio" name="surface" value="plain"><i></i>Liso</label>
      <label><input type="radio" name="surface" value="blend"><i></i>Dos tonos</label>
    </fieldset>
    <fieldset class="identity-channels"><legend>Aplicar la marca de esta empresa</legend>
      ${surfaceToggle('brandPdf','Logo en documentos','Se aplica al generar nuevos PDF internos y comerciales.')}
      ${surfaceToggle('brandAgents','Agentes IA','Logo y color dentro del espacio del equipo.')}
      ${surfaceToggle('brandPortal','Portal de clientes','Compartí el color y el logo con clientes que tengan acceso vigente.')}
    </fieldset>`;
  const tint=form.elements.brand_color;
  tint.closest('label').before(box);
  const colors=box.querySelector('.brand-colors');
  colors.prepend(tint.closest('label'));tint.after(document.createElement('span'));
  const input=box.querySelector('input[type=file]'),sample=box.querySelector('.brand-sample');
  const reset=box.querySelector('button'),status=box.querySelector('[role=status]');
  const submit=form.querySelector('[type=submit]');
  const initial=org.settings?.appearance||{};
  form.elements.surface.value=['plain','blend'].includes(initial.surface)?initial.surface:'classic';
  form.elements.brandPdf.checked=initial.pdf!==false;
  form.elements.brandAgents.checked=initial.agents!==false;
  form.elements.brandPortal.checked=initial.portal===true;
  form.elements.secondary.value=color(initial.secondary||'#09aaaf');
  const preview=()=>{
    for(const input of colors.querySelectorAll('input'))input.nextElementSibling.textContent=input.value.toUpperCase();
    box.style.setProperty('--second',form.elements.secondary.value);
    box.style.setProperty('--sample',accent(tint.value));
    sample.dataset.surface=form.elements.surface.value;
    sample.style.setProperty('--sample',accent(tint.value));
    sample.querySelector('b').textContent=form.elements.name.value||'Tu empresa';
    showMark(sample.querySelector('span'),{...org,logo_url:Object.hasOwn(form,'draftLogo')?form.draftLogo:org.logo_url});
  };
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    input.disabled=reset.disabled=submit.disabled=true;
    try{form.draftLogo=await raster(file);preview();status.textContent='Guardá la empresa para aplicar la nueva marca.'}
    catch{status.textContent='No se pudo leer el logo. Elegí una imagen más pequeña en PNG, JPG o WebP.'}
    finally{input.value='';input.disabled=reset.disabled=submit.disabled=false}
  };
  reset.onclick=()=>{form.draftLogo=null;preview();status.textContent='Al guardar se restaurará el identificador original.'};
  form.elements.name.addEventListener('input',preview);
  box.addEventListener('input',preview);preview();
}

export async function pdfLogo(org){
  if(org.settings?.appearance?.pdf===false)return null;
  const url=source(org);
  if(!url)return null;
  try{
    const img=new Image();img.src=url;await img.decode();
    if(img.naturalWidth*img.naturalHeight>4000000)return null;
    const canvas=document.createElement('canvas');
    canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    canvas.getContext('2d').drawImage(img,0,0);
    return {data:canvas.toDataURL('image/png'),ratio:canvas.width/canvas.height};
  }catch{return null}
}

export function placeLogo(doc,logo,x,y,w,h){
  if(!logo)return;
  const width=Math.min(w,h*logo.ratio);
  doc.addImage(logo.data,'PNG',x+(w-width)/2,y,width,width/logo.ratio);
}

// Only application keys are persisted. Resolve names and access from the current menu.
export function navigationPreferences(app){
  let session;
  const scope=()=>[app.mode,app.activeOrganization?.id,app.currentUser?.id].join('.');
  const valid=s=>s===session&&s.key===scope();
  function local(s){
    try{
      s.home=localStorage.getItem('sc.home.v1.'+s.key)||'';
      const list=JSON.parse(localStorage.getItem('sc.favorites.v1.'+s.key)||'[]');
      if(Array.isArray(list))s.favorites=new Set(list.filter(v=>typeof v==='string'&&/^[a-z]+$/.test(v)).slice(0,40));
    }catch{/* Use this session if browser storage is blocked. */}
  }
  function remember(s){
    try{
      localStorage.setItem('sc.home.v1.'+s.key,s.home);
      localStorage.setItem('sc.favorites.v1.'+s.key,JSON.stringify([...s.favorites]));
      return true;
    }catch{return false}
  }
  async function refresh(s){
    const {data,error}=await app.supabase.from('navigation_preferences')
      .select('favorites,home_view,revision').eq('organization_id',s.org).eq('user_id',s.user)
      .abortSignal(AbortSignal.timeout(4500)).maybeSingle();
    if(!valid(s))return;
    if(error)throw Error('navigation_read');
    if(data){
      s.revision=data.revision;
      s.home=data.home_view||'';
      s.favorites=new Set(data.favorites);
      remember(s);
    }
    if(!data&&s.favorites.size)s.message='Tus favoritos locales se sincronizarán al guardar un cambio.';
    s.online=true;
  }
  async function load(){
    const s=session={key:scope(),org:app.activeOrganization.id,user:app.currentUser.id,
      home:'',favorites:new Set(),revision:0,online:false,busy:false,message:''};
    local(s);
    if(app.mode==='demo'){s.message='Solo en este navegador.';return}
    try{await refresh(s)}
    catch{s.message='Sin sincronización. Se usarán las preferencias de este navegador.'}
  }
  async function save(home,favorites){
    const s=session;
    if(!s||!valid(s)||s.busy)return;
    if(!s.online){
      s.home=home;s.favorites=favorites;
      s.message=remember(s)?'Guardado solo en este navegador.':'El cambio dura hasta que cierres esta página.';
      return;
    }
    s.busy=true;s.message='Guardando…';
    try{
      const values={home_view:home||null,favorites:[...favorites]};
      const table=app.supabase.from('navigation_preferences');
      const query=s.revision?
        table.update({...values,revision:s.revision+1}).eq('organization_id',s.org).eq('user_id',s.user).eq('revision',s.revision):
        table.insert({...values,organization_id:s.org,user_id:s.user});
      const {data,error}=await query.select('revision').abortSignal(AbortSignal.timeout(6000)).maybeSingle();
      if(!valid(s))return;
      if(error?.code==='23505'||(!error&&!data)){
        await refresh(s);
        s.message='Hubo cambios en otro dispositivo. Revisá la selección y volvé a intentarlo.';
      }else if(error)throw Error('navigation_write');
      else{
        s.home=home;s.favorites=favorites;s.revision=data.revision;
        remember(s);
        s.message='Guardado en tu cuenta para esta empresa.';
      }
    }catch{s.message='No se pudo confirmar el cambio. Volvé a intentarlo.'}
    finally{s.busy=false}
  }
  return {load,save,get current(){return session&&valid(session)?session:null}};
}

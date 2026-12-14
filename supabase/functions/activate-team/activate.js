const origin='https://erp.scsolucionesconectadas.com.ar';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'apikey, content-type','Cache-Control':'no-store','Content-Type':'application/json'};
const result=(status,code)=>new Response(JSON.stringify({code}),{status,headers});
const attempts=new Map();
function limited(ip){
  const now=Date.now();
  for(const [key,state] of attempts)if(state.until<=now)attempts.delete(key);
  if(!attempts.has(ip)){
    if(attempts.size>=2048)return true;
    attempts.set(ip,{until:now+60000,count:0});
  }
  return ++attempts.get(ip).count>12;
}

export async function activate(req,admin){
  if(req.headers.get('origin')!==origin)return result(403,'ORIGIN');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return result(405,'METHOD');
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return result(415,'FORMAT');
  if(limited(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown'))
    return result(429,'LATER');
  let values;
  try{
    const reader=new TextDecoder('utf-8',{fatal:true});let body='',size=0;
    for await(const bytes of req.body){
      size+=bytes.length;
      if(size>4096)return result(413,'FORMAT');
      body+=reader.decode(bytes,{stream:true});
    }
    values=JSON.parse(body+reader.decode());
  }catch{return result(400,'FORMAT')}
  const {token,email,password}=values||{};
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||typeof email!=='string'||email.length>254||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return result(400,'INVALID');
  if(typeof password!=='string'||password.trim().length<12||new TextEncoder().encode(password).length>72)
    return result(400,'WEAK_INPUT');
  try{
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    const digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    const portal=values.scope==='portal';
    const {data:login,error}=await admin.rpc(portal?'resolve_portal_invite':'resolve_staff_invite',{proof:digest,contact_email:email});
    if(error)return result(503,'LATER');
    if(!login)return result(400,'INVALID');
    const {error:failed}=await admin.auth.admin.createUser(portal?{
      email:login,email_confirm:true,password,
      app_metadata:{sc_portal_digest:digest},
      user_metadata:{username:'ext_'+crypto.randomUUID().replaceAll('-','').slice(0,22),sc_apply_portal:true}
    }:{
      email:login+'@crm.sc.local',email_confirm:true,password,
      app_metadata:{sc_invite_digest:digest},user_metadata:{username:login,sc_apply_invite:true}
    });
    if(failed)return failed.code==='weak_password'?result(400,'WEAK_INPUT'):result(409,'INVALID');
    return result(201,'ACTIVATED');
  }catch{return result(503,'LATER')}
}

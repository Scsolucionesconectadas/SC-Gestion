const origin='https://erp.scsolucionesconectadas.com.ar';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'apikey, authorization, content-type, x-client-info',
  'Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status,code)=>new Response(JSON.stringify({code}),{status,headers});
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');

export async function deliver(req,{user,admin,key,from,send}){
  if(req.headers.get('origin')!==origin)return reply(403,'ORIGIN');
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply(405,'METHOD');
  if(!/^Bearer \S+$/i.test(req.headers.get('authorization')||''))return reply(401,'SESSION');
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reply(415,'FORMAT');
  let body;
  try{
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let data='',length=0;
    for await(const bytes of req.body){
      length+=bytes.length;
      if(length>1024)return reply(413,'FORMAT');
      data+=decoder.decode(bytes,{stream:true});
    }
    body=JSON.parse(data+decoder.decode());
  }catch{return reply(400,'FORMAT')}
  const {scope,org,customer,access}=body||{},portal=scope==='portal';
  if(!uuid(org)||!(portal?uuid(customer)&&uuid(access):
    scope==='team'&&typeof body.token==='string'&&/^[a-f0-9]{64}$/.test(body.token)))return reply(400,'FORMAT');
  try{
    const actor=await user.auth.getUser();
    if(actor.error||!actor.data?.user?.id)return reply(401,'SESSION');
    const check=portal?await user.rpc('manage_client_portal',{team:org,customer,operation:'status'}):
      await user.rpc('team_invitation',{org,op:'list'});
    if(check.error||!check.data||(portal&&(!check.data.pending||check.data.id!==access)))return reply(403,'ACCESS');
    if(!key||!from)return reply(503,'UNCONFIGURED');
    // Only this service ever sees the client activation token. The owner cannot choose it.
    const token=portal?hex(crypto.getRandomValues(new Uint8Array(32))):body.token;
    const proof=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
    const {data:address,error}=await admin.rpc('reserve_access_delivery',{
      org,actor:actor.data.user.id,target:portal?access:null,proof
    });
    if(error)return reply(503,'LATER');
    if(typeof address!=='string'||address.length>254||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address))return reply(409,'STALE');
    const destination=portal?'al portal de clientes':'al equipo';
    const link=origin+'/activar.html#'+(portal?'portal-':'')+token;
    const response=await send('https://api.resend.com/emails',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'access-'+proof},
      body:JSON.stringify({from,to:[address],subject:'SC Gestión · Invitación '+destination,
        text:'Te invitaron '+destination+' de SC Gestión.\n\nElegí una contraseña personal desde este enlace de un solo uso, válido durante 24 horas desde la creación de la invitación.\n\n'+link+'\n\nNo compartas el enlace. Si no esperabas esta invitación, ignorá este mensaje.'})
    });
    if(!response.ok||typeof (await response.json())?.id!=='string')return reply(502,'DELIVERY');
    return reply(200,'QUEUED');
  }catch{return reply(503,'LATER')}
}

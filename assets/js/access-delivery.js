export async function sendAccess(app,body){
  try{
    const {data,error}=await app.supabase.functions.invoke('send-access',{body,signal:AbortSignal.timeout(30000)});
    if(!error&&data?.code==='QUEUED')return {ok:true,message:'El servicio de correo aceptó la invitación.'};
    const code=error?.context?.json?(await error.context.json())?.code:data?.code;
    if(code==='UNCONFIGURED')return {ok:false,message:'Falta configurar el servicio de correo en Integraciones.'};
    if(code==='STALE')return {ok:false,message:body.scope==='portal'?'Revisá la invitación y esperá cinco minutos entre envíos.':'El enlace venció, fue revocado o ya se intentó enviar.'};
  }catch{/* No exponer detalles del proveedor. */}
  return {ok:false,message:'No pudimos confirmar el envío. Verificá la recepción antes de reintentar.'};
}

(()=>{
  let token=location.hash.slice(1);
  history.replaceState(null,'',location.pathname);
  const form=document.querySelector('form'),status=document.querySelector('[role=status]');
  const portal=token.startsWith('portal-');
  if(portal){
    token=token.slice(7);
    document.querySelector('h1').textContent='Activá tu portal de cliente';
    form.querySelector('p').textContent='Usá el correo que recibió la invitación. Tu acceso se limita a las secciones que comparten con vos.';
    const link=document.querySelector('main a');
    link.href='./portal.html';
    link.textContent='Ir al portal de clientes';
  }
  if(!/^[a-f0-9]{64}$/.test(token)){
    status.textContent='Abrí el enlace completo de la invitación o pedí uno nuevo al propietario de tu empresa.';
    return;
  }
  form.hidden=false;
  const [email,password,repeat,submit]=form.elements;
  const errors={
    WEAK_INPUT:'Elegí una contraseña más segura, de al menos 12 caracteres y hasta 72 bytes.',
    INVALID:'Revisá el correo. Si el enlace ya se usó o venció, pedí una nueva invitación.',
    LATER:'No pudimos confirmar el alta. Esperá un minuto antes de reintentar.'
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled||!token)return;
    if(password.value!==repeat.value){status.textContent='Las contraseñas no coinciden.';repeat.focus();return}
    if(password.value.trim().length<12||new TextEncoder().encode(password.value).length>72){
      status.textContent=errors.WEAK_INPUT;password.focus();return;
    }
    submit.disabled=true;
    status.textContent='Validando la invitación…';
    try{
      const cfg=window.SC_CONFIG;
      const result=await fetch(cfg.SUPABASE_URL+'/functions/v1/activate-team',{
        method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(22000),
        headers:{'Content-Type':'application/json',apikey:cfg.SUPABASE_PUBLISHABLE_KEY},
        body:JSON.stringify({token,email:email.value.trim(),password:password.value,...(portal?{scope:'portal'}:{})})
      });
      const {code}=await result.json();
      if(!result.ok||code!=='ACTIVATED'){status.textContent=errors[code]||errors.LATER;return}
      token='';form.reset();form.hidden=true;
      document.querySelector('h1').textContent='Tu cuenta está activa';
      status.textContent=portal?'Ingresá al portal con tu correo y la contraseña que elegiste.':'Ingresá con el usuario que te indicó tu empresa y la contraseña que acabás de elegir.';
    }catch{status.textContent=errors.LATER}
    finally{submit.disabled=false}
  };
})();

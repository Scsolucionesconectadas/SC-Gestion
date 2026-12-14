import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.117.2';
import {deliver} from './deliver.js';

const url=Deno.env.get('SUPABASE_URL')!;
const options={
  auth:{persistSession:false,autoRefreshToken:false},
  global:{fetch:(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(7000)})}
};
const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,options);
Deno.serve((request:Request)=>deliver(request,{
  admin,
  user:createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{...options,
    global:{...options.global,headers:{Authorization:request.headers.get('Authorization')||''}}}),
  key:Deno.env.get('RESEND_API_KEY'),from:Deno.env.get('RESEND_FROM'),send:fetch
}));

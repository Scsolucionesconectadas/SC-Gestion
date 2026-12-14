import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';
import { activate } from './activate.js';

const url = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000) }) }
});

// No session exists at first login. The single-use invitation plus contact address authorize this request.
Deno.serve((request: Request) => activate(request, admin));

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';
import { contactAddress, verifiedAddress, verifyContact } from './verification.ts';

const DEFAULT_ORIGINS = [
  'https://erp.scsolucionesconectadas.com.ar',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  'http://127.0.0.1:4174',
  'http://localhost:4174'
];
const GENERIC_MESSAGE = 'Si el usuario existe y tiene un correo de recuperación válido, recibirá un enlace para definir una contraseña nueva.';

function origins() {
  return new Set([
    ...DEFAULT_ORIGINS,
    ...(Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map(value => value.trim()).filter(Boolean)
  ]);
}

function cors(origin: string) {
  return {
    'Access-Control-Allow-Origin': origins().has(origin) ? origin : DEFAULT_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(payload: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character] || character);
}

Deno.serve(async request => {
  const origin = request.headers.get('Origin') || '';
  const headers = cors(origin);
  if (origin && !origins().has(origin)) return json({ error: 'Origin not allowed' }, 403, headers);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, headers);
  if (Number(request.headers.get('content-length') || 0) > 4_000) return json({ error: 'Request too large' }, 413, headers);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const resendFrom = Deno.env.get('RESEND_FROM');
  const hashSecret = Deno.env.get('RECOVERY_HASH_SECRET');
  if (!supabaseUrl || !serviceRoleKey || !resendKey || !resendFrom || !hashSecret) {
    return json({ code: 'RECOVERY_UNAVAILABLE', error: 'Recovery service is not configured' }, 503, headers);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400, headers);
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  if (body.action !== undefined) {
    if (!['verification-status', 'request-code', 'confirm-code'].includes(String(body.action))) {
      return json({ code: 'UNKNOWN_ACTION' }, 400, headers);
    }
    try {
      const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1] || '';
      return await verifyContact(admin, token, body, (payload, status) => json(payload, status, headers),
        value => sha256(hashSecret + '|verification|' + value), async (email, code) => {
          const result = await fetch('https://api.resend.com/emails', {
            method: 'POST', signal: AbortSignal.timeout(15_000),
            headers: { Authorization: 'Bearer ' + resendKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: resendFrom, to: [email], subject: 'Verificá tu correo en SC Gestión',
              text: 'Ingresá este código en Seguridad de tu cuenta: ' + code + '. Vence en 15 minutos.' })
          });
          return result.ok;
        });
    } catch {
      return json({ code: 'UNAVAILABLE' }, 503, headers);
    }
  }
  const username = String(body.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,80}$/.test(username)) return json({ message: GENERIC_MESSAGE }, 202, headers);

  const requester = `${request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'}|${request.headers.get('user-agent')?.slice(0, 180) || 'unknown'}`;
  const [usernameHash, requesterHash] = await Promise.all([
    sha256(`${hashSecret}|user|${username}`),
    sha256(`${hashSecret}|requester|${requester}`)
  ]);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: rateError } = await admin
    .from('password_recovery_attempts')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', oneHourAgo)
    .or(`username_hash.eq.${usernameHash},requester_hash.eq.${requesterHash}`);
  if (rateError) return json({ code: 'RECOVERY_UNAVAILABLE', error: 'Recovery service is not available' }, 503, headers);
  if ((count || 0) >= 5) return json({ message: GENERIC_MESSAGE }, 202, headers);

  const { data: attempt, error: attemptError } = await admin
    .from('password_recovery_attempts')
    .insert({ username_hash: usernameHash, requester_hash: requesterHash })
    .select('id')
    .single();
  if (attemptError || !attempt) return json({ code: 'RECOVERY_UNAVAILABLE', error: 'Recovery service is not available' }, 503, headers);

  const finish = async (status: 'sent' | 'ignored' | 'failed') => {
    await admin.from('password_recovery_attempts').update({ status }).eq('id', attempt.id);
    return json({ message: GENERIC_MESSAGE }, 202, headers);
  };

  const { data: profile } = await admin
    .from('profiles')
    .select('id,username,full_name,email,active')
    .eq('username', username)
    .maybeSingle();
  const recoveryEmail = contactAddress(profile?.email);
  if (!profile?.active || !recoveryEmail) return finish('ignored');
  try {
    if (!await verifiedAddress(admin, profile.id, recoveryEmail)) return finish('ignored');
  } catch {
    return finish('failed');
  }

  const { data: authResult, error: authError } = await admin.auth.admin.getUserById(profile.id);
  const authEmail = authResult.user?.email;
  if (authError || !authEmail) return finish('ignored');

  const redirectTo = DEFAULT_ORIGINS[0] + '/';
  const { data: linkResult, error: linkError } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: authEmail,
    options: { redirectTo }
  });
  const actionLink = linkResult.properties?.action_link;
  if (linkError || !actionLink) return finish('failed');

  const displayName = escapeHtml(String(profile.full_name || 'usuario de SC Gestión'));
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `recovery-${attempt.id}`
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [recoveryEmail],
        reply_to: Deno.env.get('RESEND_REPLY_TO') || undefined,
        subject: 'Recuperá tu acceso a SC Gestión',
        text: `Hola ${profile.full_name || ''}. Abrí este enlace para definir una contraseña nueva: ${actionLink}`,
        html: `<p>Hola ${displayName},</p><p>Recibimos una solicitud para cambiar la contraseña de tu cuenta de SC Gestión.</p><p><a href="${escapeHtml(actionLink)}">Definir una contraseña nueva</a></p><p>Si no hiciste esta solicitud, ignorá este mensaje.</p>`
      }),
      signal: AbortSignal.timeout(20_000)
    });
    if (!response.ok) return finish('failed');
    return finish('sent');
  } catch {
    return finish('failed');
  }
});

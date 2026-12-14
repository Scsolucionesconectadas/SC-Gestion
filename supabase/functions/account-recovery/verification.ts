import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';

export function contactAddress(value: unknown) {
  const email = String(value ?? '').trim().toLowerCase();
  return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) && !email.endsWith('@crm.sc.local') ? email : '';
}

export async function verifiedAddress(admin: SupabaseClient, userId: string, email: string) {
  if (!email) return false;
  const { data, error } = await admin.from('recovery_email_verifications')
    .select('user_id').eq('user_id', userId).eq('verified_email', email).maybeSingle();
  if (error) throw new Error('Verification unavailable');
  return Boolean(data);
}

// Only inspect the claims after Auth has verified this exact bearer token.
function recentlyAuthenticated(token: string, hasFactor: boolean) {
  try {
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const recent = Date.now() / 1000 - 900;
    return (!hasFactor || claims.aal === 'aal2') && Array.isArray(claims.amr) &&
      claims.amr.some((entry: { method: string; timestamp: number }) =>
        entry.method === 'password' && entry.timestamp >= recent);
  } catch {
    return false;
  }
}

type Reply = (payload: Record<string, unknown>, status: number) => Response;

export async function verifyContact(
  admin: SupabaseClient, token: string, body: Record<string, unknown>, reply: Reply,
  hash: (value: string) => Promise<string>, sendCode: (email: string, code: string) => Promise<boolean>
) {
  if (!token) return reply({ code: 'LOGIN_REQUIRED' }, 401);
  const { data: identity, error } = await admin.auth.getUser(token);
  const user = identity?.user;
  if (error || !user) return reply({ code: 'LOGIN_REQUIRED' }, 401);
  const profile = await admin.from('profiles').select('email,active').eq('id', user.id).single();
  if (!profile.data?.active) return reply({ code: 'INACTIVE' }, 403);
  const email = contactAddress(profile.data.email);
  if (body.action === 'verification-status') {
    return reply({ email, verified: await verifiedAddress(admin, user.id, email) }, 200);
  }
  if (!email) return reply({ code: 'CONTACT_REQUIRED' }, 422);
  if (!recentlyAuthenticated(token, Boolean(user.factors?.some(factor => factor.status === 'verified')))) {
    return reply({ code: 'LOGIN_REQUIRED' }, 403);
  }
  if (body.action === 'request-code') {
    const code = crypto.randomUUID().slice(0, 13).replace('-', '').toUpperCase();
    const challengeHash = await hash(user.id + '|' + email + '|' + code);
    const reserved = await admin.rpc('reserve_recovery_verification', {
      p_user: user.id, p_email: email, p_hash: challengeHash
    });
    if (reserved.error) return reply({ code: 'UNAVAILABLE' }, 503);
    if (!reserved.data) return reply({ code: 'WAIT' }, 429);
    if (!await sendCode(email, code)) return reply({ code: 'MAIL_UNAVAILABLE' }, 503);
    return reply({ sent: true }, 200);
  }
  const code = String(body.code ?? '').trim().toUpperCase();
  if (!/^[0-9A-F]{12}$/.test(code)) return reply({ code: 'INVALID_CODE' }, 422);
  const result = await admin.from('recovery_email_verifications')
    .update({ verified_email: email, pending_email: null, challenge_hash: null, expires_at: null })
    .eq('user_id', user.id).eq('pending_email', email)
    .eq('challenge_hash', await hash(user.id + '|' + email + '|' + code))
    .gt('expires_at', new Date().toISOString()).select('user_id').maybeSingle();
  if (result.error) return reply({ code: 'UNAVAILABLE' }, 503);
  return result.data ? reply({ verified: true }, 200) : reply({ code: 'INVALID_CODE' }, 422);
}

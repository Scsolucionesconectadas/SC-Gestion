create table public.recovery_email_verifications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verified_email text,
  pending_email text,
  challenge_hash text,
  requested_at timestamptz not null,
  expires_at timestamptz
);
alter table public.recovery_email_verifications enable row level security;
revoke all on public.recovery_email_verifications from public, anon, authenticated;
grant select, insert, update, delete on public.recovery_email_verifications to service_role;

create function public.reserve_recovery_verification(p_user uuid, p_email text, p_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.recovery_email_verifications as v
    (user_id, pending_email, challenge_hash, requested_at, expires_at)
    values (p_user, p_email, p_hash, now(), now() + interval '15 minutes')
  on conflict (user_id) do update set
    pending_email = excluded.pending_email, challenge_hash = excluded.challenge_hash,
    requested_at = excluded.requested_at, expires_at = excluded.expires_at
  where v.requested_at <= now() - interval '5 minutes';
  return found;
end;
$$;
revoke all on function public.reserve_recovery_verification(uuid,text,text) from public, anon, authenticated;
grant execute on function public.reserve_recovery_verification(uuid,text,text) to service_role;

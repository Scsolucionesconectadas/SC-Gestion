create table if not exists public.password_recovery_attempts (
  id uuid primary key default gen_random_uuid(),
  username_hash text not null check (username_hash ~ '^[0-9a-f]{64}$'),
  requester_hash text not null check (requester_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'received' check (status in ('received','sent','ignored','failed','rate_limited')),
  created_at timestamptz not null default now()
);

create index if not exists password_recovery_attempts_username_created_idx
  on public.password_recovery_attempts(username_hash, created_at desc);

create index if not exists password_recovery_attempts_requester_created_idx
  on public.password_recovery_attempts(requester_hash, created_at desc);

alter table public.password_recovery_attempts enable row level security;

revoke all on table public.password_recovery_attempts from public, anon, authenticated;
grant select, insert, update, delete on table public.password_recovery_attempts to service_role;

comment on table public.password_recovery_attempts is
  'Private rate-limit ledger used only by the account-recovery Edge Function.';

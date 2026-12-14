-- Keep the platform operator separate from all operational memberships.
create table private.sc_operators(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  home_id uuid not null references public.organizations(id) on delete cascade
);
alter table private.sc_operators enable row level security;
revoke all on private.sc_operators from public,anon,authenticated;
-- Operator assignment is independent of signups, names and ordinary ownership.

alter table public.industry_profiles add column plan_code text not null default 'pilot'
  check(plan_code in ('pilot','base','services','retail','complete'));
alter table public.industry_history add column plan_code text,add column included text[];
create or replace function private.log_industry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.revision:=old.revision+1;
  new.updated_at:=now();
  new.updated_by:=auth.uid();
  insert into public.industry_history(organization_id,revision,sectors,modules,updated_by,updated_at,plan_code,included)
  values(new.organization_id,new.revision,new.sectors,new.modules,new.updated_by,new.updated_at,new.plan_code,new.included);
  return new;
end $$;

create function private.sc_operator_home() returns uuid
language sql stable security definer set search_path='' as $$
  select s.home_id from private.sc_operators s
  where s.user_id=auth.uid() and private.has_org_role(s.home_id,array['owner'])
$$;
revoke all on function private.sc_operator_home() from public,anon,authenticated;

create function private.sc_accounts() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',o.id,'name',o.name,'status',o.status,'internal',o.id=operator.home,
    'plan',p.plan_code,'modules',p.modules,'revision',p.revision,
    'users',(select count(*) from public.memberships m where m.organization_id=o.id and m.active)
  ) order by (o.id=operator.home) desc, o.name),'[]'::jsonb)
  from (select private.sc_operator_home() as home) operator
  join public.organizations o on operator.home is not null
  join public.industry_profiles p on p.organization_id=o.id
$$;
create function public.sc_accounts() returns jsonb
language sql stable security invoker set search_path='' as $$select private.sc_accounts()$$;
revoke all on function private.sc_accounts(),public.sc_accounts() from public,anon;
grant execute on function private.sc_accounts(),public.sc_accounts() to authenticated;

create function private.sc_set_plan(target uuid,code text,expected_revision integer) returns void
language plpgsql security definer set search_path='' as $$
declare home uuid:=private.sc_operator_home(); features text[];
begin
  if home is null or target=home then raise exception 'operator_required' using errcode='42501'; end if;
  features:=case code when 'base' then '{}'::text[] when 'services' then array['agenda','orders']
    when 'retail' then array['stock','sales'] when 'complete' then array['agenda','orders','stock','sales'] end;
  if features is null then raise exception 'unknown_plan' using errcode='23514'; end if;
  update public.industry_profiles set plan_code=code,included=features
    where organization_id=target and revision=expected_revision and modules <@ features;
  if not found then raise exception 'review_active_modules_or_revision' using errcode='23514'; end if;
end $$;
create function public.sc_set_plan(target uuid,code text,expected_revision integer) returns void
language sql security invoker set search_path='' as $$select private.sc_set_plan(target,code,expected_revision)$$;
revoke all on function private.sc_set_plan(uuid,text,integer),public.sc_set_plan(uuid,text,integer) from public,anon;
grant execute on function private.sc_set_plan(uuid,text,integer),public.sc_set_plan(uuid,text,integer) to authenticated;

-- Delegate existing authorization and creation. Configuration and membership commit atomically.
create function public.create_guided_organization(new_name text,new_slug text,new_currency text,
    activity text,features text[]) returns uuid language plpgsql security invoker set search_path='' as $$
declare org uuid;
begin
  org:=public.create_organization(new_name,new_slug,new_currency);
  update public.industry_profiles set sectors=array[activity],modules=features where organization_id=org;
  if not found then raise exception 'profile_unavailable'; end if;
  return org;
end $$;
revoke all on function public.create_guided_organization(text,text,text,text,text[]) from public,anon;
grant execute on function public.create_guided_organization(text,text,text,text,text[]) to authenticated;

-- Only operators explicitly provisioned at SC can open a workspace or alter its subscription.
-- No account is promoted by this migration.
revoke insert, delete, update(status,slug) on public.organizations from authenticated,anon,public;

create table private.sc_subscriptions(
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  seats integer check(seats between 1 and 100000),
  review_on date,
  revision integer not null default 1
);
create table private.sc_events(
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor uuid not null,
  target_org uuid not null,
  action text not null check(action in ('created','plan','subscription')),
  details jsonb not null
);
create index sc_events_by_target on private.sc_events(target_org, id desc);
revoke all on private.sc_subscriptions,private.sc_events from public,anon,authenticated;
alter table private.sc_subscriptions enable row level security;
alter table private.sc_events enable row level security;
insert into private.sc_subscriptions(organization_id) select id from public.organizations;

create function private.sc_init_subscription() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.sc_subscriptions(organization_id) values(new.id);
  return new;
end $$;
revoke all on function private.sc_init_subscription() from public,anon,authenticated;
create trigger sc_init_subscription after insert on public.organizations
  for each row execute function private.sc_init_subscription();

-- All membership entry points, including reactivation, share this check.
create function private.sc_check_seats() returns trigger
language plpgsql security definer set search_path='' as $$
declare seat_limit integer;
begin
  if not new.active then return new; end if;
  if tg_op='UPDATE' and old.active and new.organization_id=old.organization_id then return new; end if;
  select seats into strict seat_limit from private.sc_subscriptions
    where organization_id=new.organization_id for update;
  if seat_limit is not null and (select count(*) from public.memberships m
      where m.organization_id=new.organization_id and m.active and m.user_id<>new.user_id)>=seat_limit then
    raise exception 'sc_seat_limit' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.sc_check_seats() from public,anon,authenticated;
create trigger sc_check_seats before insert or update of active,organization_id on public.memberships
  for each row execute function private.sc_check_seats();

-- Keep the existing public signature for both the guided and previous clients.
create function private.sc_create_organization(new_name text,new_slug text,new_currency text)
returns uuid language plpgsql security definer set search_path='' as $$
declare org uuid;
begin
  if private.sc_operator_home() is null then
    raise exception 'operator_required' using errcode='42501';
  end if;
  if new_slug is null or length(trim(new_slug))>90 or trim(new_slug)!~'^[a-z0-9]+(-[a-z0-9]+)*$'
    or new_name is null or length(trim(new_name)) not between 2 and 120
    or new_currency is null or new_currency not in ('ARS','USD') then
    raise exception 'invalid_organization' using errcode='23514';
  end if;
  insert into public.organizations(name,slug,default_currency)
  values(trim(new_name),trim(new_slug),new_currency) returning id into org;
  insert into public.memberships(organization_id,user_id,role,active) values(org,auth.uid(),'owner',true);
  insert into private.sc_events(actor,target_org,action,details)
    values(auth.uid(),org,'created',jsonb_build_object('currency',new_currency));
  return org;
end $$;
create or replace function public.create_organization(new_name text,new_slug text,new_currency text default 'ARS')
returns uuid language sql security invoker set search_path='' as $$
  select private.sc_create_organization(new_name,new_slug,new_currency)
$$;
revoke all on function private.sc_create_organization(text,text,text),public.create_organization(text,text,text) from public,anon;
grant execute on function private.sc_create_organization(text,text,text),public.create_organization(text,text,text) to authenticated;

create or replace function private.sc_accounts() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',o.id,'name',o.name,'status',o.status,'internal',o.id=operator.home,
    'plan',p.plan_code,'modules',p.modules,'revision',p.revision,
    'seats',s.seats,'review_on',s.review_on,'subscription_revision',s.revision,
    'users',(select count(*) from public.memberships m where m.organization_id=o.id and m.active),
    'last_event',(select jsonb_build_object('at',e.occurred_at,'action',e.action)
      from private.sc_events e where e.target_org=o.id order by e.id desc limit 1)
  ) order by (o.id=operator.home) desc,o.name),'[]'::jsonb)
  from (select private.sc_operator_home() as home) operator
  join public.organizations o on operator.home is not null
  join public.industry_profiles p on p.organization_id=o.id
  join private.sc_subscriptions s on s.organization_id=o.id
$$;

create function private.sc_change_subscription(target uuid,seat_limit integer,next_review date,
  new_status text,expected_revision integer) returns void
language plpgsql security definer set search_path='' as $$
declare home uuid:=private.sc_operator_home(); previous_status text; previous private.sc_subscriptions;
begin
  if home is null or target is null or target=home then
    raise exception 'operator_required' using errcode='42501';
  end if;
  select * into previous from private.sc_subscriptions where organization_id=target for update;
  if not found or previous.revision is distinct from expected_revision then
    raise exception 'stale_subscription' using errcode='40001';
  end if;
  select status into previous_status from public.organizations where id=target for update;
  if previous_status='archived' or new_status is null or new_status not in ('active','suspended') then
    raise exception 'invalid_status' using errcode='23514';
  end if;
  if seat_limit is not null and (seat_limit not between 1 and 100000 or
      seat_limit < (select count(*) from public.memberships where organization_id=target and active)) then
    raise exception 'sc_seat_limit' using errcode='23514';
  end if;
  update private.sc_subscriptions set seats=seat_limit,review_on=next_review,revision=revision+1
    where organization_id=target;
  update public.organizations set status=new_status where id=target and status<>new_status;
  insert into private.sc_events(actor,target_org,action,details)
    values(auth.uid(),target,'subscription',jsonb_build_object(
      'previous_status',previous_status,'status',new_status,'seats',seat_limit,
      'previous_seats',previous.seats,'previous_review',previous.review_on,'review',next_review));
end $$;
create function public.sc_change_subscription(target uuid,seat_limit integer,next_review date,
  new_status text,expected_revision integer) returns void
language sql security invoker set search_path='' as $$
  select private.sc_change_subscription(target,seat_limit,next_review,new_status,expected_revision)
$$;
revoke all on function private.sc_change_subscription(uuid,integer,date,text,integer),
  public.sc_change_subscription(uuid,integer,date,text,integer) from public,anon;
grant execute on function private.sc_change_subscription(uuid,integer,date,text,integer),
  public.sc_change_subscription(uuid,integer,date,text,integer) to authenticated;

create function private.sc_log_plan() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.plan_code is distinct from new.plan_code and auth.uid() is not null then
    insert into private.sc_events(actor,target_org,action,details)
      values(auth.uid(),new.organization_id,'plan',jsonb_build_object('before',old.plan_code,'after',new.plan_code));
  end if;
  return new;
end $$;
revoke all on function private.sc_log_plan() from public,anon,authenticated;
create trigger sc_log_plan after update of plan_code on public.industry_profiles
  for each row execute function private.sc_log_plan();

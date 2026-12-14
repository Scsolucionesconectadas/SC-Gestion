-- Invitation tokens are returned once. Only their SHA-256 digests reach storage.
create table private.team_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  employee_id uuid,
  username text not null check (username ~ '^[a-z][a-z0-9._-]{1,30}[a-z0-9]$' and position('..' in username)=0),
  full_name text not null check (length(full_name) between 2 and 120),
  contact text not null check (length(contact)<=254 and contact ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    and contact not like '%.local' and contact not like '%.invalid'),
  role text not null check(role in ('commercial','collaborator','project_manager','accounting','viewer')),
  digest text unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours',
  cancelled_at timestamptz,
  accepted_by uuid references public.profiles(id),
  accepted_at timestamptz,
  foreign key (organization_id,employee_id) references public.employees(organization_id,id)
);
revoke all on private.team_invitations from public,anon,authenticated;
create unique index team_open_login on private.team_invitations(organization_id,username) where digest is not null;
create index team_invite_created on private.team_invitations(organization_id,created_at);
create index team_invite_employee on private.team_invitations(organization_id,employee_id) where employee_id is not null;

create function private.team_access(org uuid,op text,details jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  login text:=lower(btrim(details->>'username'));
  job text:=details->>'role';
  person text:=btrim(details->>'name');
  employee uuid:=nullif(details->>'employee','')::uuid;
  contact_email text:=lower(btrim(details->>'email'));
  raw_token text;
  expires timestamptz;
  can_staff boolean;
  seat_count integer;
begin
  if not private.has_org_role(org,array['owner']) or not private.has_org_permission(org,'team.manage')
     or not exists(select from public.profiles where id=actor and active and not must_change_password)
    then raise exception 'owner_required' using errcode='42501'; end if;
  can_staff:=private.has_org_permission(org,'employees.write') and private.has_org_permission(org,'employees.view');
  if op='list' then
    return jsonb_build_object(
      'employees',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.full_name,'username',e.pending_username,'role',e.pending_role) order by e.full_name)
        from public.employees e where can_staff and e.organization_id=org and e.active and e.pending_username is not null and e.profile_id is null),'[]'::jsonb),
      'invites',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.full_name,'username',t.username,
        'employee',t.employee_id,'role',t.role,'expires',t.expires_at) order by t.created_at desc)
        from private.team_invitations t where t.organization_id=org and t.digest is not null and (can_staff or t.employee_id is null)),'[]'::jsonb));
  end if;
  if op='revoke' then
    update private.team_invitations set digest=null,cancelled_at=now()
      where id=(details->>'id')::uuid and organization_id=org and digest is not null;
    if not found then raise exception 'invite_stale'; end if;
    return '{"revoked":true}';
  end if;
  if op is distinct from 'create' then raise exception 'invalid_action'; end if;
  select seats into strict seat_count from private.sc_subscriptions where organization_id=org for update;
  if exists(select from public.profiles where lower(username)=login) then raise exception 'login_taken'; end if;
  if employee is not null then
    if not can_staff then raise exception 'employee_permission' using errcode='42501'; end if;
    select e.full_name into person from public.employees e where e.organization_id=org and e.id=employee and e.active
      and e.profile_id is null and e.pending_username=login and e.pending_role=job for share;
    if not found then raise exception 'employee_changed'; end if;
  elsif exists(select from public.employees e where e.organization_id=org and e.pending_username=login)
    then raise exception 'use_pending'; end if;
  if (select count(*) from private.team_invitations where organization_id=org and created_at>now()-interval '1 hour')>=40
    then raise exception 'invite_limit'; end if;
  update private.team_invitations set digest=null,cancelled_at=now()
    where organization_id=org and digest is not null and expires_at<=now();
  if exists(select from private.team_invitations t where t.organization_id=org and t.digest is not null
      and (t.username=login or t.employee_id=employee)) then raise exception 'already_invited'; end if;
  if seat_count is not null and seat_count<=
      (select count(*) from public.memberships m where m.organization_id=org and m.active)+
      (select count(*) from private.team_invitations t where t.organization_id=org and t.digest is not null)
    then raise exception 'sc_seat_limit'; end if;
  raw_token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into private.team_invitations(organization_id,created_by,employee_id,username,full_name,contact,role,digest)
    values(org,actor,employee,login,person,contact_email,job,encode(sha256(convert_to(raw_token,'UTF8')),'hex'))
    returning expires_at into expires;
  return jsonb_build_object('token',raw_token,'expires',expires);
end $$;
revoke all on function private.team_access(uuid,text,jsonb) from public,anon;
grant execute on function private.team_access(uuid,text,jsonb) to authenticated;
create function public.team_invitation(org uuid,op text,details jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select private.team_access(org,op,details)$$;
revoke all on function public.team_invitation(uuid,text,jsonb) from public,anon;
grant execute on function public.team_invitation(uuid,text,jsonb) to authenticated;

-- The activation service receives only the login to create. Never expose the lookup to the browser.
create function public.resolve_staff_invite(proof text,contact_email text) returns text
language sql security definer set search_path='' as $$
  select t.username from private.team_invitations t
  where t.digest=proof and t.contact=lower(btrim(contact_email)) and t.expires_at>clock_timestamp()
$$;
revoke all on function public.resolve_staff_invite(text,text) from public,anon,authenticated;
grant execute on function public.resolve_staff_invite(text,text) to service_role;

-- Auth may write the server-only app metadata AFTER inserting the user, in the same transaction.
-- The user marker only schedules validation. Re-read the privileged proof at commit, never from user metadata.
create function private.finish_staff_invite() returns trigger
language plpgsql security definer set search_path='' as $$
declare t private.team_invitations;
begin
  select i.* into strict t from private.team_invitations i join auth.users u
    on u.id=new.id and u.email=new.email and i.digest=u.raw_app_meta_data->>'sc_invite_digest' for update of i;
  if t.expires_at<=clock_timestamp() or new.email is distinct from (t.username||'@crm.sc.local')
    or not exists(select from public.memberships m join public.profiles p on p.id=m.user_id
       join public.organizations o on o.id=m.organization_id where m.organization_id=t.organization_id
       and m.user_id=t.created_by and m.role='owner' and m.active and p.active and not p.must_change_password
       and o.status='active' for share of m,p,o)
    then raise exception 'invalid_invitation' using errcode='42501'; end if;
  update public.profiles set full_name=t.full_name,email=t.contact where id=new.id and username=t.username;
  if not found then raise exception 'missing_profile'; end if;
  insert into public.memberships(organization_id,user_id,role,active) values(t.organization_id,new.id,t.role,true);
  if t.employee_id is not null then
    if not exists(select from public.industry_profiles i where i.organization_id=t.organization_id
        and not ('employees'=any(i.paused_modules)) and not ('employees'=any(i.excluded_modules)))
      then raise exception 'employee_module_paused'; end if;
    update public.employees set profile_id=new.id,pending_username=null,pending_role=null
      where organization_id=t.organization_id and id=t.employee_id and active and profile_id is null
        and pending_username=t.username and pending_role=t.role and full_name=t.full_name;
    if not found then raise exception 'employee_changed'; end if;
  end if;
  update private.team_invitations set accepted_at=now(),accepted_by=new.id,digest=null where id=t.id;
  return new;
end $$;
revoke all on function private.finish_staff_invite() from public,anon,authenticated;
create constraint trigger sc_finish_staff_invite after insert on auth.users
  deferrable initially deferred for each row
  when (new.raw_app_meta_data ? 'sc_invite_digest' or new.raw_user_meta_data ? 'sc_apply_invite') execute function private.finish_staff_invite();

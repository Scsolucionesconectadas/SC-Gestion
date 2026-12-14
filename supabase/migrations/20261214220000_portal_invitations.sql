-- Existing grants stay active. Unclaimed grants have no viewer and cannot read anything.
alter table private.portal_access alter column viewer drop not null,
  add column invite_proof text,
  add column invited_until timestamptz,
  add column accepted_at timestamptz,
  add column delivery_at timestamptz,
  add check (viewer is not null or invited_until is not null),
  add check (invite_proof is null or (viewer is null and invite_proof ~ '^[a-f0-9]{64}$'));
create unique index portal_invite_proof on private.portal_access(invite_proof) where invite_proof is not null;
create index portal_history on private.portal_access(organization_id,client_id,granted_at desc);
create index portal_invitation_rate on private.portal_access(organization_id,granted_at)
  where invited_until is not null;
alter table private.team_invitations add column delivery_at timestamptz;

-- An enabled base app must also be part of the company's plan.
create function private.portal_sections(ip public.industry_profiles) returns text[]
language sql immutable security invoker set search_path='' as $$
  select array(select feature from unnest(array['projects','quotes','billing','support','orders']) feature
    where not(feature=any(ip.paused_modules)) and not(feature=any(ip.excluded_modules))
      and (feature<>'orders' or ('orders'=any(ip.modules) and 'orders'=any(ip.included))))
$$;
revoke all on function private.portal_sections(public.industry_profiles) from public,anon,authenticated;

create or replace function private.manage_client_portal(team uuid,customer uuid,operation text,expected uuid,
  recipient text,features text[],days integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare person public.clients; previous private.portal_access; account uuid;
begin
  if not private.has_org_role(team,array['owner']) or not private.portal_auth_ready() then
    raise exception 'owner_required' using errcode='42501';
  end if;
  select * into person from public.clients
    where id=customer and organization_id=team for update;
  if not found or person.status<>'active' or person.merged_into_id is not null then
    raise exception 'invalid_client' using errcode='42501';
  end if;
  if operation='history' then
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'granted_at',h.granted_at,'expires_at',h.expires_at,'sections',h.sections,
      'revoked_at',h.revoked_at,'accepted_at',h.accepted_at,'invited_until',h.invited_until,
      'author',p.full_name,'revoked_by',r.full_name) order by h.granted_at desc),'[]'::jsonb)
      from (select * from private.portal_access where organization_id=team and client_id=customer
        order by granted_at desc limit 20) h
      left join public.profiles p on p.id=h.granted_by left join public.profiles r on r.id=h.revoked_by);
  end if;
  select * into previous from private.portal_access where client_id=customer and revoked_at is null;
  if operation in ('grant','invite','revoke') then
    if previous.id is distinct from expected then
      raise exception 'stale_grant' using errcode='40001';
    end if;
    if operation in ('grant','invite') then
      if days is null or days not in (7,30,90) or features is null
         or cardinality(features) not between 1 and 5 or array_ndims(features)<>1
         or not (features <@ array['projects','quotes','billing','support','orders']::text[])
         or cardinality(features)<>(select count(distinct f) from unnest(features) f)
         or nullif(lower(trim(recipient)),'') is null or lower(trim(person.email)) is distinct from lower(trim(recipient)) then
        raise exception 'invalid_access' using errcode='23514';
      end if;
      if not exists(select from public.industry_profiles ip where ip.organization_id=team
          and features <@ private.portal_sections(ip)) then
        raise exception 'section_unavailable' using errcode='23514';
      end if;
      select u.id into account from auth.users u where lower(u.email)=lower(trim(recipient))
        and private.portal_identity(u.id,lower(trim(recipient)));
      if operation='invite' then
        if exists(select from auth.users where lower(email)=lower(trim(recipient)))
          or length(recipient)>254 or lower(trim(recipient)) !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
          or lower(trim(recipient)) like '%.local' then
          raise exception 'recipient_unavailable' using errcode='23514';
        end if;
        perform 1 from public.organizations where id=team for update;
        if (select count(*) from private.portal_access where organization_id=team and invited_until is not null
            and granted_at>now()-interval '1 hour')>=20 then raise exception 'invite_limit'; end if;
      elsif account is null then
        raise exception 'recipient_unavailable' using errcode='23514';
      end if;
    end if;
    update private.portal_access set revoked_at=now(),revoked_by=auth.uid() where id=previous.id;
    if operation='revoke' then return null; end if;
    insert into private.portal_access(organization_id,client_id,viewer,email,sections,granted_by,expires_at,invited_until)
      values(team,customer,account,lower(trim(recipient)),features,auth.uid(),now()+make_interval(days=>days),
        case when operation='invite' then now()+interval '24 hours' end)
      returning * into previous;
  elsif operation is distinct from 'status' then
    raise exception 'invalid_operation' using errcode='23514';
  end if;
  if previous.id is null then return null; end if;
  return jsonb_build_object('id',previous.id,'expires_at',previous.expires_at,'sections',previous.sections,
    'pending',previous.viewer is null,'invited_until',previous.invited_until,'active',previous.expires_at>now() and private.portal_identity(previous.viewer,previous.email));
end $$;

create or replace function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'access_id',a.id,'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
    'orders',case when 'orders'=any(a.sections) and 'orders'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('id',j.id,'title',j.title,'status',j.approval,'date',j.starts_at::date,
        'time',to_char(j.starts_at,'HH24:MI'),'minutes',j.minutes,'revision',j.revision)
      from public.service_jobs j where j.organization_id=a.organization_id and j.client_id=c.id
        and j.kind='orders' and j.status<>'cancelled' and j.approval<>'none'
      order by (j.approval='pending') desc,j.starts_at desc,j.id limit 30) end,
    'projects',case when 'projects'=any(a.sections) and 'projects'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',p.name,'status',p.status,'progress',p.progress,'date',p.due_date)
      from public.projects p where p.organization_id=a.organization_id and p.client_id=c.id
      order by p.updated_at desc,p.id limit 30) end,
    'quotes',case when 'quotes'=any(a.sections) and 'quotes'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',q.document_code,'status',q.status,'amount',q.amount,'currency',q.currency,'date',q.valid_until)
      from public.proposals q where q.organization_id=a.organization_id and q.converted_client_id=c.id
      and q.status in ('enviada','aceptada','rechazada','vencida')
      order by q.updated_at desc,q.id limit 30) end,
    'billing',case when 'billing'=any(a.sections) and 'billing'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',b.internal_number,'status',b.status,'amount',b.total,'currency',b.currency,'date',b.issue_date,
        'balance',case when b.document_type not in ('invoice','debit_note') then null
          when b.status='paid' then 0 else greatest(0,b.total-coalesce((select sum(pay.amount) from public.payments pay
          where pay.invoice_id=b.id and pay.organization_id=b.organization_id and pay.currency=b.currency),0)) end)
      from public.invoices b where b.organization_id=a.organization_id and b.client_id=c.id
      and b.status in ('issued','partially_paid','paid','overdue') and not b.is_fiscal
      order by b.issue_date desc nulls last,b.id limit 30) end,
    'support',case when 'support'=any(a.sections) and 'support'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',t.subject,'status',t.status,'date',t.target_on)
      from public.support_tickets t where t.organization_id=a.organization_id and t.client_id=c.id
      order by t.created_at desc,t.id limit 30) end
    ) order by o.name,c.business_name,a.id),'[]'::jsonb)
    from private.portal_access a join public.organizations o on o.id=a.organization_id and o.status='active'
    join public.industry_profiles ip on ip.organization_id=a.organization_id
    join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
      and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>now()
      and private.portal_identity(a.viewer,a.email));
end $$;

create or replace function private.review_order(job uuid,expected integer,accept boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.portal_auth_ready() or accept is null then
    raise exception 'not_allowed' using errcode='42501'; end if;
  perform 1 from private.portal_access a join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
    join public.organizations o on o.id=c.organization_id and o.status='active'
    join public.industry_profiles ip on ip.organization_id=o.id
    join public.service_jobs j on j.client_id=c.id and j.organization_id=o.id
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>clock_timestamp()
      and private.portal_identity(a.viewer,a.email) and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
      and 'orders'=any(a.sections) and 'orders'=any(private.portal_sections(ip))
      and j.id=job and j.kind='orders' and j.approval='pending' and j.status='new' and j.revision=expected
    for share of a,c,o,ip;
  if not found then raise exception 'not_allowed' using errcode='42501'; end if;
  update public.service_jobs set approval=case when accept then 'approved' else 'declined' end,
    decided_at=clock_timestamp(),decided_by=auth.uid()
    where id=job and kind='orders' and status='new' and approval='pending' and revision=expected;
  if not found then raise exception 'job_changed' using errcode='40001'; end if;
end $$;

create or replace function private.team_access(org uuid,op text,details jsonb) returns jsonb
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
  if not private.portal_auth_ready() or not private.has_org_role(org,array['owner']) or not private.has_org_permission(org,'team.manage')
     or not exists(select from public.profiles where id=actor and active and not must_change_password)
    then raise exception 'owner_required' using errcode='42501'; end if;
  can_staff:=private.has_org_permission(org,'employees.write') and private.has_org_permission(org,'employees.view');
  if op='list' then
    return jsonb_build_object(
      'history',coalesce((select jsonb_agg(jsonb_build_object('username',i.username,'role',i.role,
        'created',i.created_at,'accepted',i.accepted_at,'revoked',i.cancelled_at,'expires',i.expires_at)
        order by i.created_at desc) from (select * from private.team_invitations where organization_id=org
          and (can_staff or employee_id is null) order by created_at desc limit 20) i),'[]'::jsonb),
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

-- A validated owner session is checked by the mail service before this service-only reservation.
create function public.reserve_access_delivery(org uuid,actor uuid,target uuid,proof text) returns text
language plpgsql security definer set search_path='' as $$
declare address text;
begin
  if proof is null or proof !~ '^[a-f0-9]{64}$' or not exists(
    select from public.memberships m join public.profiles p on p.id=m.user_id
      join public.organizations o on o.id=m.organization_id
    where m.organization_id=org and m.user_id=actor and m.active and m.role='owner'
      and p.active and not p.must_change_password and o.status='active')
    then return null; end if;
  if target is null then
    update private.team_invitations set delivery_at=clock_timestamp()
      where digest=proof and organization_id=org and created_by=actor and expires_at>clock_timestamp()
        and delivery_at is null and cancelled_at is null and accepted_at is null returning contact into address;
  else
    update private.portal_access a set invite_proof=proof,delivery_at=clock_timestamp()
      from public.clients c where a.id=target and a.organization_id=org and a.granted_by=actor
        and c.id=a.client_id and c.organization_id=org and c.status='active' and c.merged_into_id is null
        and lower(trim(c.email))=a.email and a.viewer is null and a.revoked_at is null
        and a.invited_until>clock_timestamp() and a.expires_at>clock_timestamp()
        and (a.delivery_at is null or a.delivery_at<now()-interval '5 minutes')
      returning a.email into address;
  end if;
  return address;
end $$;
revoke all on function public.reserve_access_delivery(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_access_delivery(uuid,uuid,uuid,text) to service_role;

create function public.resolve_portal_invite(proof text,contact_email text) returns text
language sql security definer set search_path='' as $$
  select a.email from private.portal_access a where a.invite_proof=proof and a.viewer is null
    and a.email=lower(trim(contact_email)) and a.revoked_at is null
    and a.invited_until>clock_timestamp() and a.expires_at>clock_timestamp()
$$;
revoke all on function public.resolve_portal_invite(text,text) from public,anon,authenticated;
grant execute on function public.resolve_portal_invite(text,text) to service_role;

-- Consume the invitation in the Auth transaction. Never create an ERP membership.
create function private.finish_portal_invite() returns trigger language plpgsql security definer set search_path='' as $$
declare invitation uuid;
begin
  select a.id into strict invitation from private.portal_access a
    join auth.users u on u.id=new.id and u.raw_app_meta_data->>'sc_portal_digest'=a.invite_proof
    join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
    join public.memberships m on m.organization_id=a.organization_id and m.user_id=a.granted_by
    join public.profiles p on p.id=m.user_id join public.organizations o on o.id=m.organization_id
    where a.viewer is null and a.email=lower(u.email) and u.email_confirmed_at is not null and a.revoked_at is null
      and a.invited_until>clock_timestamp() and a.expires_at>clock_timestamp()
      and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
      and m.active and m.role='owner' and p.active and not p.must_change_password and o.status='active'
      and private.portal_identity(u.id,a.email) for update of a for share of c,m,p,o;
  update private.portal_access set viewer=new.id,invite_proof=null,accepted_at=clock_timestamp() where id=invitation;
  return new;
end $$;
revoke all on function private.finish_portal_invite() from public,anon,authenticated;
create constraint trigger sc_finish_portal_invite after insert on auth.users
  deferrable initially deferred for each row
  when (new.raw_app_meta_data ? 'sc_portal_digest' or new.raw_user_meta_data ? 'sc_apply_portal')
  execute function private.finish_portal_invite();

-- One active, explicitly scoped external viewer per client. Keep superseded grants for audit.
create table private.portal_access (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  viewer uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  sections text[] not null check(cardinality(sections) between 1 and 4 and
    sections <@ array['projects','quotes','billing','support']::text[]),
  granted_by uuid not null,
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null check(expires_at>granted_at),
  revoked_at timestamptz,
  revoked_by uuid,
  foreign key(client_id,organization_id) references public.clients(id,organization_id) on delete cascade
);
create unique index portal_current_client on private.portal_access(client_id) where revoked_at is null;
create index portal_by_viewer on private.portal_access(viewer,expires_at);
alter table private.portal_access enable row level security;
revoke all on private.portal_access from public,anon,authenticated;

create function private.close_client_portal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status<>'active' or new.merged_into_id is not null
    or lower(trim(new.email)) is distinct from lower(trim(old.email)) then
    update private.portal_access set revoked_at=now(),revoked_by=auth.uid()
    where client_id=old.id and revoked_at is null;
  end if;
  return new;
end $$;
revoke all on function private.close_client_portal() from public,anon,authenticated;
create trigger close_portal_on_change after update of email,status,merged_into_id on public.clients
  for each row execute function private.close_client_portal();

-- Both the authenticated identifier and the confirmed email must still match.
create function private.portal_identity(account uuid,recipient text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from auth.users u join public.profiles p on p.id=u.id
    where u.id=account and lower(u.email)=recipient and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
      and p.active and not p.must_change_password
      and not exists(select from public.memberships m where m.user_id=account)
  )
$$;
revoke all on function private.portal_identity(uuid,text) from public,anon,authenticated;

create function private.portal_auth_ready() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (coalesce(auth.jwt()->>'aal','')='aal2'
    or not exists(select from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified'))
    and exists(select from public.profiles p where p.id=auth.uid() and p.active and not p.must_change_password)
$$;
revoke all on function private.portal_auth_ready() from public,anon,authenticated;

create function private.manage_client_portal(team uuid,customer uuid,operation text,expected uuid,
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
  select * into previous from private.portal_access where client_id=customer and revoked_at is null;
  if operation in ('grant','revoke') then
    if previous.id is distinct from expected then
      raise exception 'stale_grant' using errcode='40001';
    end if;
    if operation='grant' then
      if days is null or days not in (7,30,90) or features is null
         or cardinality(features) not between 1 and 4 or array_ndims(features)<>1
         or not (features <@ array['projects','quotes','billing','support']::text[])
         or cardinality(features)<>(select count(distinct f) from unnest(features) f)
         or nullif(lower(trim(recipient)),'') is null or lower(trim(person.email)) is distinct from lower(trim(recipient)) then
        raise exception 'invalid_access' using errcode='23514';
      end if;
      select u.id into account from auth.users u where lower(u.email)=lower(trim(recipient))
        and private.portal_identity(u.id,lower(trim(recipient)));
      if account is null then
        raise exception 'recipient_unavailable' using errcode='23514';
      end if;
    end if;
    update private.portal_access set revoked_at=now(),revoked_by=auth.uid() where id=previous.id;
    if operation='revoke' then return null; end if;
    insert into private.portal_access(organization_id,client_id,viewer,email,sections,granted_by,expires_at)
      values(team,customer,account,lower(trim(recipient)),features,auth.uid(),now()+make_interval(days=>days))
      returning * into previous;
  elsif operation is distinct from 'status' then
    raise exception 'invalid_operation' using errcode='23514';
  end if;
  if previous.id is null then return null; end if;
  return jsonb_build_object('id',previous.id,'expires_at',previous.expires_at,'sections',previous.sections,
    'active',previous.expires_at>now() and private.portal_identity(previous.viewer,previous.email));
end $$;
create function public.manage_client_portal(team uuid,customer uuid,operation text,expected uuid default null,
  recipient text default null,features text[] default null,days integer default null) returns jsonb
language sql security invoker set search_path='' as $$
  select private.manage_client_portal(team,customer,operation,expected,recipient,features,days)
$$;
revoke all on function private.manage_client_portal(uuid,uuid,text,uuid,text,text[],integer),
  public.manage_client_portal(uuid,uuid,text,uuid,text,text[],integer) from public,anon;
grant execute on function private.manage_client_portal(uuid,uuid,text,uuid,text,text[],integer),
  public.manage_client_portal(uuid,uuid,text,uuid,text,text[],integer) to authenticated;

-- No organization, viewer or customer supplied by the browser. Keep internal fields out.
create function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
    'projects',case when 'projects'=any(a.sections) then array(
      select jsonb_build_object('title',p.name,'status',p.status,'progress',p.progress,'date',p.due_date)
      from public.projects p where p.organization_id=a.organization_id and p.client_id=c.id
      order by p.updated_at desc,p.id limit 30) end,
    'quotes',case when 'quotes'=any(a.sections) then array(
      select jsonb_build_object('title',q.document_code,'status',q.status,'amount',q.amount,'currency',q.currency,'date',q.valid_until)
      from public.proposals q where q.organization_id=a.organization_id and q.converted_client_id=c.id
      and q.status in ('enviada','aceptada','rechazada','vencida')
      order by q.updated_at desc,q.id limit 30) end,
    'billing',case when 'billing'=any(a.sections) then array(
      select jsonb_build_object('title',b.internal_number,'status',b.status,'amount',b.total,'currency',b.currency,'date',b.issue_date)
      from public.invoices b where b.organization_id=a.organization_id and b.client_id=c.id
      and b.status in ('issued','partially_paid','paid','overdue') and not b.is_fiscal
      order by b.issue_date desc nulls last,b.id limit 30) end,
    'support',case when 'support'=any(a.sections) then array(
      select jsonb_build_object('title',t.subject,'status',t.status,'date',t.target_on)
      from public.support_tickets t where t.organization_id=a.organization_id and t.client_id=c.id
      order by t.created_at desc,t.id limit 30) end
    ) order by o.name,c.business_name,a.id),'[]'::jsonb)
    from private.portal_access a join public.organizations o on o.id=a.organization_id and o.status='active'
    join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
      and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>now()
      and private.portal_identity(a.viewer,a.email));
end $$;
create function public.client_portal() returns jsonb
language sql stable security invoker set search_path='' as $$select private.client_portal()$$;
revoke all on function private.client_portal(),public.client_portal() from public,anon;
grant execute on function private.client_portal(),public.client_portal() to authenticated;

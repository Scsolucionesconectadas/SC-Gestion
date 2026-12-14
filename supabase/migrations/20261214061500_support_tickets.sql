-- Internal service desk. No message is sent to the customer by these operations.
create function private.can_use_support(company uuid,writing boolean) returns boolean
language sql stable security invoker set search_path='' as $$
  select private.has_org_permission(company,'clients.view') and private.has_org_permission(company,'tasks.view')
    and (not writing or private.has_org_permission(company,'tasks.write'))
$$;
revoke all on function private.can_use_support(uuid,boolean) from public,anon;
grant execute on function private.can_use_support(uuid,boolean) to authenticated;

create table public.support_tickets(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  contract_id uuid,
  subject text not null check(length(trim(subject)) between 3 and 140),
  description text not null check(length(trim(description)) between 3 and 3000),
  assigned_to uuid not null,
  priority text not null check(priority in ('normal','high','urgent')),
  target_on date not null check(isfinite(target_on)),
  status text not null default 'open' check(status in ('open','working','waiting','resolved')),
  first_response_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  revision integer not null default 1,
  foreign key(client_id,organization_id) references public.clients(id,organization_id),
  foreign key(project_id,organization_id) references public.projects(id,organization_id),
  foreign key(contract_id,organization_id) references public.service_contracts(id,organization_id),
  foreign key(organization_id,assigned_to) references public.memberships(organization_id,user_id),
  unique(id,organization_id),
  unique(id,project_id,organization_id)
);
create index tickets_client on public.support_tickets(organization_id,client_id,status);
create index tickets_contract on public.support_tickets(organization_id,contract_id);
create table public.support_messages(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  ticket_id uuid not null,
  kind text not null check(kind in ('note','answer','waiting','customer','resolve','reopen')),
  message text not null check(length(trim(message)) between 1 and 3000),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  revision integer not null,
  foreign key(ticket_id,organization_id) references public.support_tickets(id,organization_id) on delete cascade,
  unique(organization_id,ticket_id,revision)
);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets,public.support_messages from public,anon,authenticated;
grant select on public.support_tickets,public.support_messages to authenticated;
grant insert(organization_id,client_id,project_id,contract_id,subject,description,assigned_to,priority,target_on),
  update(assigned_to,priority,target_on) on public.support_tickets to authenticated;
create policy support_read on public.support_tickets for select to authenticated using(private.can_use_support(organization_id,false));
create policy support_thread on public.support_messages for select to authenticated using(private.can_use_support(organization_id,false));
create policy support_open on public.support_tickets for insert to authenticated with check(
  private.can_use_support(organization_id,true)
  and (project_id is null or private.has_org_permission(organization_id,'projects.view'))
  and (contract_id is null or private.has_org_permission(organization_id,'billing.view')));
create policy support_assign on public.support_tickets for update to authenticated
  using(private.can_use_support(organization_id,true) and status<>'resolved')
  with check(private.can_use_support(organization_id,true));

create function private.validate_ticket() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.memberships m join public.profiles p on p.id=m.user_id
    where m.organization_id=new.organization_id and m.user_id=new.assigned_to and m.active and p.active)
    then raise exception 'inactive_assignee' using errcode='23514'; end if;
  if tg_op='UPDATE' then
    new.revision:=old.revision+1;
    return new;
  end if;
  if not exists(select 1 from public.clients c where c.id=new.client_id and c.organization_id=new.organization_id and c.status='active')
    or (new.project_id is not null and not exists(select 1 from public.projects p where p.id=new.project_id
      and p.client_id=new.client_id and p.organization_id=new.organization_id))
    or (new.contract_id is not null and not exists(select 1 from public.service_contracts c where c.id=new.contract_id
      and c.organization_id=new.organization_id and c.client_id=new.client_id and c.active
      and new.project_id is not null and (c.project_id is null or c.project_id=new.project_id)))
    then raise exception 'invalid_ticket_scope' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function private.validate_ticket() from public,anon,authenticated;
create trigger validate_ticket before insert or update of assigned_to,priority,target_on on public.support_tickets
  for each row execute function private.validate_ticket();

create function private.add_support_message(company uuid,ticket uuid,expected_revision integer,action text,body text)
returns integer language plpgsql security definer set search_path='' as $$
declare item public.support_tickets; next_state text;
begin
  if auth.uid() is null or private.can_use_support(company,true) is not true then
    raise exception 'support_access' using errcode='42501'; end if;
  select * into item from public.support_tickets t where t.id=ticket and t.organization_id=company for update;
  if not found then raise exception 'support_access' using errcode='42501'; end if;
  if item.revision is distinct from expected_revision then raise exception 'stale_ticket' using errcode='40001';end if;
  if (item.status='resolved')<>(action='reopen') or action is null or action not in ('note','answer','waiting','customer','resolve','reopen')
    then raise exception 'invalid_transition' using errcode='23514'; end if;
  next_state:=case action when 'resolve' then 'resolved' when 'waiting' then 'waiting'
    when 'note' then item.status else 'working' end;
  insert into public.support_messages(organization_id,ticket_id,kind,message,revision)
    values(company,ticket,action,trim(body),item.revision+1);
  update public.support_tickets set status=next_state,revision=item.revision+1,
    first_response_at=case when action in ('answer','waiting','resolve') then coalesce(item.first_response_at,now()) else item.first_response_at end,
    resolved_at=case when action='resolve' then now() else null end
    where id=ticket and organization_id=company;
  return item.revision+1;
end $$;
create function public.add_support_message(company uuid,ticket uuid,expected_revision integer,action text,body text)
returns integer language sql security invoker set search_path='' as $$
  select private.add_support_message(company,ticket,expected_revision,action,body)
$$;
revoke all on function private.add_support_message(uuid,uuid,integer,text,text),public.add_support_message(uuid,uuid,integer,text,text) from public,anon;
grant execute on function private.add_support_message(uuid,uuid,integer,text,text),public.add_support_message(uuid,uuid,integer,text,text) to authenticated;

alter table public.project_time_entries add column ticket_id uuid,
  add foreign key(ticket_id,project_id,organization_id) references public.support_tickets(id,project_id,organization_id);
grant insert(ticket_id) on public.project_time_entries to authenticated;
create index time_by_ticket on public.project_time_entries(organization_id,ticket_id,work_date) where ticket_id is not null;
create policy time_ticket_scope on public.project_time_entries as restrictive for insert to authenticated
  with check(ticket_id is null or (private.can_use_support(organization_id,true) and exists(
    select 1 from public.support_tickets t where t.id=project_time_entries.ticket_id
      and t.organization_id=project_time_entries.organization_id and t.project_id=project_time_entries.project_id
      and t.status<>'resolved')));

-- Derive consumption from approved time only. No second mutable balance.
create view public.support_usage with (security_invoker=true) as
  select s.id,s.organization_id,c.client_id,c.id as contract_id,s.starts_on,s.ends_on,c.hours_included,
    coalesce(sum(e.hours),0) as used_hours
  from public.service_periods s
  join public.service_contracts c on c.id=s.contract_id and c.organization_id=s.organization_id
  join public.invoices i on i.id=s.invoice_id and i.organization_id=s.organization_id
  left join public.support_tickets t on t.organization_id=s.organization_id and t.contract_id=c.id
  left join public.project_time_entries e on e.ticket_id=t.id and e.organization_id=t.organization_id
    and e.review_state='approved' and e.work_date between s.starts_on and s.ends_on
  where i.status in ('issued','paid','partially_paid','overdue') and private.can_use_support(s.organization_id,false)
    and private.has_org_permission(s.organization_id,'projects.view')
  group by s.id,c.id;
revoke all on public.support_usage from public,anon,authenticated;
grant select on public.support_usage to authenticated;

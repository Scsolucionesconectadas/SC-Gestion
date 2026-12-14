-- Customer retainers are separate from the SaaS plans managed by SC.
create table public.service_contracts(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null,
  project_id uuid,
  responsible_id uuid not null,
  service text not null check(length(trim(service)) between 2 and 140),
  currency text not null check(currency in ('ARS','USD')),
  fee numeric(14,2) not null check(fee>0 and fee<1000000000000),
  hours_included numeric(7,2) not null default 0 check(hours_included>=0 and hours_included<100000),
  interval_months integer not null check(interval_months in (1,3,6,12)),
  starts_on date not null check(starts_on between date '1900-01-01' and date '9998-12-31'),
  ends_on date check(isfinite(ends_on) and ends_on>=starts_on),
  due_days integer not null default 10 check(due_days between 0 and 365),
  active boolean not null default true,
  period_no integer not null default 0,
  next_on date not null,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key(client_id,organization_id) references public.clients(id,organization_id),
  foreign key(project_id,organization_id) references public.projects(id,organization_id),
  foreign key(organization_id,responsible_id) references public.memberships(organization_id,user_id),
  unique(id,organization_id)
);
create index service_contracts_due on public.service_contracts(organization_id,next_on) where active;
create index service_contracts_client on public.service_contracts(organization_id,client_id);
create table public.service_periods(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  contract_id uuid not null,
  starts_on date not null,
  ends_on date not null check(ends_on>=starts_on),
  invoice_id uuid not null unique,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key(contract_id,organization_id) references public.service_contracts(id,organization_id) on delete cascade,
  foreign key(invoice_id,organization_id) references public.invoices(id,organization_id),
  unique(organization_id,contract_id,starts_on)
);
alter table public.service_contracts enable row level security;
alter table public.service_periods enable row level security;
revoke all on public.service_contracts,public.service_periods from public,anon,authenticated;
grant select on public.service_contracts,public.service_periods to authenticated;
grant insert(organization_id,client_id,project_id,responsible_id,service,currency,fee,hours_included,
  interval_months,starts_on,ends_on,due_days),update(active,responsible_id) on public.service_contracts to authenticated;
create policy contract_read on public.service_contracts for select to authenticated using(private.has_org_permission(organization_id,'billing.view'));
create policy period_read on public.service_periods for select to authenticated using(private.has_org_permission(organization_id,'billing.view'));
create policy contract_add on public.service_contracts for insert to authenticated with check(
  private.has_org_permission(organization_id,'billing.view') and private.has_org_permission(organization_id,'billing.write')
  and private.has_org_permission(organization_id,'clients.view')
  and (project_id is null or private.has_org_permission(organization_id,'projects.view')));
create policy contract_change on public.service_contracts for update to authenticated
  using(private.has_org_permission(organization_id,'billing.view') and private.has_org_permission(organization_id,'billing.write'))
  with check(private.has_org_permission(organization_id,'billing.view') and private.has_org_permission(organization_id,'billing.write'));

create function private.check_service_contract() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' then
    new.next_on:=new.starts_on;
    if not exists(select 1 from public.clients c where c.id=new.client_id and c.organization_id=new.organization_id and c.status='active')
      or (new.project_id is not null and not exists(select 1 from public.projects p where p.id=new.project_id
        and p.organization_id=new.organization_id and p.client_id=new.client_id)) then
      raise exception 'invalid_contract_client' using errcode='23514';
    end if;
  end if;
  if new.active and not exists(select 1 from public.memberships m join public.profiles p on m.user_id=p.id
      where m.organization_id=new.organization_id and m.user_id=new.responsible_id and m.active and p.active) then
    raise exception 'invalid_contract_assignee' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.check_service_contract() from public,anon,authenticated;
create trigger check_service_contract before insert or update of active,responsible_id on public.service_contracts
  for each row execute function private.check_service_contract();

create function private.prepare_service_period(company uuid,contract uuid,expected_start date)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  item public.service_contracts; invoice uuid; following date; last_day date; ref text; description_text text;
begin
  if auth.uid() is null or private.has_org_permission(company,'billing.view') is not true
    or private.has_org_permission(company,'billing.write') is not true then
    raise exception 'billing_access' using errcode='42501';
  end if;
  select * into item from public.service_contracts where organization_id=company and id=contract for update;
  if not found then raise exception 'contract_access' using errcode='42501'; end if;
  select invoice_id into invoice from public.service_periods
    where organization_id=company and contract_id=contract and starts_on=expected_start;
  if found then return invoice; end if;
  if not item.active or item.next_on is distinct from expected_start or item.ends_on<expected_start
    or not exists(select 1 from public.clients c where c.organization_id=company and c.id=item.client_id and c.status='active')
    or (item.project_id is not null and not exists(select 1 from public.projects p where p.id=item.project_id and p.organization_id=company and p.client_id=item.client_id))
    or not exists(select 1 from public.memberships m join public.profiles pr on m.user_id=pr.id
      where m.organization_id=company and m.user_id=item.responsible_id and m.active and pr.active) then
    raise exception 'contract_changed' using errcode='23514';
  end if;
  if exists(select 1 from public.service_periods s join public.invoices i on i.id=s.invoice_id
    where s.contract_id=contract and s.organization_id=company and i.status in ('draft','pending_approval')) then
    raise exception 'period_in_review' using errcode='23514';
  end if;
  following:=(item.starts_on+make_interval(months=>(item.period_no+1)*item.interval_months))::date;
  last_day:=least(following-1,item.ends_on);
  ref:='AB-'||to_char(expected_start,'YYYYMMDD')||'-'||upper(left(replace(contract::text,'-',''),12));
  description_text:=item.service||' · '||to_char(expected_start,'DD/MM/YYYY')||' al '||to_char(last_day,'DD/MM/YYYY');
  insert into public.invoices(organization_id,client_id,project_id,internal_number,description,currency,
    subtotal,total,status,due_date,created_by,is_fiscal)
    values(company,item.client_id,item.project_id,ref,description_text,item.currency,
      item.fee,item.fee,'draft',null,auth.uid(),false) returning id into invoice;
  insert into public.invoice_items(organization_id,invoice_id,description,quantity,unit_price)
    values(company,invoice,description_text,1,item.fee);
  insert into public.service_periods(organization_id,contract_id,starts_on,ends_on,invoice_id)
    values(company,contract,expected_start,last_day,invoice);
  update public.service_contracts set next_on=following,period_no=period_no+1 where id=contract and organization_id=company;
  return invoice;
end $$;
create function public.prepare_service_period(company uuid,contract uuid,expected_start date)
returns uuid language sql security invoker set search_path='' as $$
  select private.prepare_service_period(company,contract,expected_start)
$$;
revoke all on function private.prepare_service_period(uuid,uuid,date),public.prepare_service_period(uuid,uuid,date) from public,anon;
grant execute on function private.prepare_service_period(uuid,uuid,date),public.prepare_service_period(uuid,uuid,date) to authenticated;

create function public.issue_service_period(company uuid,document uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare issued date; days integer;
begin
  if private.has_org_permission(company,'billing.view') is not true or private.has_org_permission(company,'billing.write') is not true
    then raise exception 'billing_access' using errcode='42501'; end if;
  select (now() at time zone o.timezone)::date,c.due_days into issued,days
    from public.service_periods s join public.service_contracts c on c.id=s.contract_id and c.organization_id=s.organization_id
    join public.organizations o on o.id=s.organization_id where s.invoice_id=document and s.organization_id=company;
  if not found then raise exception 'invalid_period' using errcode='23514'; end if;
  update public.invoices set status='issued',issue_date=issued,due_date=issued+days,approved_by=auth.uid()
    where id=document and organization_id=company and status='draft' and not is_fiscal;
  if not found then raise exception 'stale_period' using errcode='40001'; end if;
end $$;
revoke all on function public.issue_service_period(uuid,uuid) from public,anon;
grant execute on function public.issue_service_period(uuid,uuid) to authenticated;

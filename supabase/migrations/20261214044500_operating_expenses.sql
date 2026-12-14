-- Internal movements. No connection to payment providers.
create table public.operating_expenses(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid,
  supplier text not null check(length(trim(supplier)) between 1 and 120),
  description text not null check(length(trim(description)) between 1 and 240),
  amount numeric(14,2) not null check(amount > 0 and amount < 1000000000000),
  currency text not null check(currency in ('ARS','USD')),
  due_on date not null,
  paid_on date,
  voided boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  resolved_by uuid,
  resolved_at timestamptz,
  foreign key(project_id,organization_id) references public.projects(id,organization_id),
  check(paid_on is null or not voided)
);
create index operating_expenses_by_organization on public.operating_expenses(organization_id,id);
create index operating_expenses_by_project on public.operating_expenses(project_id,organization_id);
alter table public.operating_expenses enable row level security;
revoke all on public.operating_expenses from public,anon,authenticated;
grant select,insert(id,organization_id,project_id,supplier,description,amount,currency,due_on,paid_on),
  update(paid_on,voided) on public.operating_expenses to authenticated;
create policy expenses_read on public.operating_expenses for select to authenticated
  using(private.has_org_permission(organization_id,'billing.view'));
create policy expenses_add on public.operating_expenses for insert to authenticated
  with check(private.has_org_permission(organization_id,'billing.view')
    and private.has_org_permission(organization_id,'billing.write')
    and (project_id is null or private.has_org_permission(organization_id,'projects.view')));
create policy expenses_close on public.operating_expenses for update to authenticated
  using(private.has_org_permission(organization_id,'billing.view')
    and private.has_org_permission(organization_id,'billing.write') and paid_on is null and not voided)
  with check(private.has_org_permission(organization_id,'billing.write') and (paid_on is not null or voided));
create function private.stamp_expense() returns trigger language plpgsql security invoker set search_path='' as $$
declare local_day date;
begin
  if new.paid_on is not null then
    select (now() at time zone coalesce(o.timezone,'America/Argentina/Buenos_Aires'))::date
      into local_day from public.organizations o where o.id=new.organization_id;
    if local_day is null or new.paid_on>local_day then raise exception 'payment_date' using errcode='23514'; end if;
  end if;
  if new.paid_on is not null or new.voided then
    new.resolved_at:=clock_timestamp();
    new.resolved_by:=auth.uid();
  end if;
  return new;
end $$;
revoke all on function private.stamp_expense() from public,anon,authenticated;
create trigger operating_expense_status before insert or update on public.operating_expenses
  for each row execute function private.stamp_expense();

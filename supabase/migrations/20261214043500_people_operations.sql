-- Employment data is accessible only to explicitly authorized personnel.
set search_path=pg_catalog,public,extensions;
insert into public.permission_catalog(code,module,label,position)
values ('employees.records','Recursos humanos','Administrar legajos, contratos, licencias y asistencia',212);

create table public.staff_catalog(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check(kind in ('branch','position','cost_center')),
  label text not null check(length(trim(label)) between 1 and 120),
  description text not null default '' check(length(description)<=2000),
  unique(organization_id,id)
);
create unique index staff_catalog_label on public.staff_catalog(organization_id,kind,lower(trim(label)));
alter table public.staff_catalog enable row level security;
revoke all on public.staff_catalog from public,anon,authenticated;
grant select,insert(organization_id,kind,label,description) on public.staff_catalog to authenticated;
create policy staff_catalog_read on public.staff_catalog for select to authenticated
  using (private.has_org_permission(organization_id,'employees.view'));
create policy staff_catalog_add on public.staff_catalog for insert to authenticated
  with check (private.has_org_permission(organization_id,'employees.view') and private.has_org_permission(organization_id,'employees.write'));

alter table public.employees
  add column branch_id uuid,
  add column cost_center_id uuid,
  add column profile_id uuid,
  add foreign key (organization_id,branch_id) references public.staff_catalog(organization_id,id),
  add foreign key (organization_id,cost_center_id) references public.staff_catalog(organization_id,id),
  add foreign key (organization_id,profile_id) references public.memberships(organization_id,user_id) on delete set null (profile_id);
create unique index employee_profile_unique on public.employees(organization_id,profile_id) where profile_id is not null;
create index employees_branch on public.employees(organization_id,branch_id);
create index employees_cost on public.employees(organization_id,cost_center_id);
grant insert(branch_id,cost_center_id,profile_id),update(branch_id,cost_center_id,profile_id) on public.employees to authenticated;
create function private.staff_links() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.branch_id is not null and not exists(select 1 from public.staff_catalog c
      where c.organization_id=new.organization_id and c.id=new.branch_id and c.kind='branch') then
    raise exception 'invalid_branch' using errcode='23514';
  end if;
  if new.cost_center_id is not null and not exists(select 1 from public.staff_catalog c
      where c.organization_id=new.organization_id and c.id=new.cost_center_id and c.kind='cost_center') then
    raise exception 'invalid_cost_center' using errcode='23514';
  end if;
  if new.profile_id is not null and (tg_op='INSERT' or new.profile_id is distinct from old.profile_id)
     and not exists(select 1 from public.memberships m where m.organization_id=new.organization_id
      and m.user_id=new.profile_id and m.active) then
    raise exception 'invalid_profile' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.staff_links() from public,anon,authenticated;
create trigger employee_links before insert or update of profile_id,branch_id,cost_center_id on public.employees
 for each row execute function private.staff_links();

create table public.staff_files(
  organization_id uuid not null,
  employee_id uuid not null,
  file_number text not null check(length(trim(file_number)) between 1 and 40),
  contract_kind text not null check(contract_kind in ('permanent','term','services','other')),
  starts_on date not null,
  ends_on date check(ends_on>=starts_on),
  revision integer not null default 1,
  primary key(organization_id,employee_id),
  foreign key(organization_id,employee_id) references public.employees(organization_id,id) on delete cascade
);
create unique index staff_file_number on public.staff_files(organization_id,lower(trim(file_number)));
create table public.staff_days(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  employee_id uuid not null,
  kind text not null check(kind in ('leave','vacation','attendance')),
  starts_on date not null,
  ends_on date not null check(ends_on>=starts_on),
  minutes integer,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_by uuid not null default auth.uid(),
  decided_by uuid,
  decided_at timestamptz,
  foreign key(organization_id,employee_id) references public.employees(organization_id,id) on delete cascade,
  check (case when kind='attendance' then minutes is not null and minutes between 1 and 1440 and starts_on=ends_on
    else minutes is null end),
  exclude using gist(organization_id with =,employee_id with =,daterange(starts_on,ends_on,'[]') with &&)
    where (status<>'rejected')
);
create index staff_days_by_employee on public.staff_days(organization_id,employee_id,starts_on desc);
alter table public.staff_days enable row level security;
alter table public.staff_files enable row level security;
revoke all on public.staff_days,public.staff_files from public,anon,authenticated;
grant select,insert(organization_id,employee_id,kind,starts_on,ends_on,minutes),update(status)
  on public.staff_days to authenticated;
grant select,insert(organization_id,employee_id,file_number,contract_kind,starts_on,ends_on),
  update(file_number,contract_kind,starts_on,ends_on) on public.staff_files to authenticated;

create function private.manage_records(org uuid) returns boolean language sql stable security invoker set search_path='' as $$
  select private.has_org_permission(org,'employees.view') and private.has_org_permission(org,'employees.records')
$$;
revoke all on function private.manage_records(uuid) from public,anon;
grant execute on function private.manage_records(uuid) to authenticated;
create policy staff_files_hr on public.staff_files for all to authenticated
  using (private.manage_records(organization_id)) with check (private.manage_records(organization_id));
create policy staff_days_hr on public.staff_days for all to authenticated
  using (private.manage_records(organization_id)) with check (private.manage_records(organization_id));

create function private.staff_record_check() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.employees e where e.organization_id=new.organization_id and e.id=new.employee_id and e.active) then
    raise exception 'inactive_employee' using errcode='23514';
  end if;
  if tg_table_name='staff_files' then
    if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
    return new;
  end if;
  if tg_op='UPDATE' then
    if old.status<>'pending' or new.status not in ('approved','rejected') then
      raise exception 'invalid_transition' using errcode='23514';
    end if;
  elsif new.kind='attendance' then
    new.status:='approved';
  end if;
  if new.status<>'pending' then
    new.decided_by:=auth.uid();
    new.decided_at:=clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function private.staff_record_check() from public,anon,authenticated;
create trigger staff_days_check before insert or update on public.staff_days
  for each row execute function private.staff_record_check();
create trigger staff_files_check before insert or update on public.staff_files
  for each row execute function private.staff_record_check();

-- A delegated team manager cannot grant or remove access to employment records.
create function private.staff_grants() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if auth.uid() is not null and
     (tg_op='INSERT' or old.permission_overrides->'employees.records' is distinct from new.permission_overrides->'employees.records')
     and (new.permission_overrides ? 'employees.records' or (tg_op='UPDATE' and old.permission_overrides ? 'employees.records'))
     and not private.has_org_role(new.organization_id,array['owner']) then
    raise exception 'owner_required' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.staff_grants() from public,anon,authenticated;
create trigger staff_grants before insert or update of permission_overrides on public.memberships
  for each row execute function private.staff_grants();

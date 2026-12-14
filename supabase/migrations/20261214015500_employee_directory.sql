-- Professional information only. Employment does not confer application access.
insert into public.permission_catalog(code,module,label,position) values
  ('employees.view','Recursos humanos','Consultar empleados y organigrama',210),
  ('employees.write','Recursos humanos','Gestionar fichas laborales',211);

create table public.employees(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 120),
  department text not null check (char_length(trim(department)) between 1 and 100),
  job_title text not null check (char_length(trim(job_title)) between 1 and 120),
  job_description text not null default '' check(char_length(job_description)<=2000),
  manager_id uuid,
  active boolean not null default true,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,manager_id) references public.employees(organization_id,id),
  check(manager_id is null or (active and manager_id<>id))
);
create index employees_reports on public.employees(organization_id,manager_id);
alter table public.employees enable row level security;
revoke all on public.employees from public,anon,authenticated;
grant select, insert(organization_id,full_name,department,job_title,job_description,manager_id),
  update(full_name,department,job_title,job_description,manager_id,active) on public.employees to authenticated;
create policy employees_read on public.employees for select to authenticated
  using (private.has_org_permission(organization_id,'employees.view'));
create policy employees_add on public.employees for insert to authenticated
  with check (private.has_org_permission(organization_id,'employees.view')
    and private.has_org_permission(organization_id,'employees.write'));
create policy employees_edit on public.employees for update to authenticated
  using (private.has_org_permission(organization_id,'employees.view')
    and private.has_org_permission(organization_id,'employees.write'))
  with check (private.has_org_permission(organization_id,'employees.view')
    and private.has_org_permission(organization_id,'employees.write'));

-- Serialize graph changes in each company. Read committed gets a fresh snapshot after waiting.
create function private.employee_hierarchy() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='UPDATE' then
    new.revision:=old.revision+1;
    new.updated_at:=clock_timestamp();
    if (old.manager_id,old.active) is not distinct from (new.manager_id,new.active) then return new; end if;
  end if;
  if not (private.has_org_permission(new.organization_id,'employees.view')
          and private.has_org_permission(new.organization_id,'employees.write')) then
    raise exception 'employee_permission' using errcode='42501';
  end if;
  if current_setting('transaction_isolation')='repeatable read' then
    raise exception 'use read committed or serializable' using errcode='40001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text, 731));
  if not new.active and exists (select 1 from public.employees e
    where e.organization_id=new.organization_id and e.manager_id=new.id) then
    raise exception 'employee_reassign' using errcode='23514';
  end if;
  if new.manager_id is not null then
    if not exists (select 1 from public.employees e where e.organization_id=new.organization_id
        and e.id=new.manager_id and e.active) then
      raise exception 'employee_manager' using errcode='23514';
    end if;
    if exists (
      with recursive chain(id) as (
        select new.manager_id union
        select e.manager_id from public.employees e join chain c on e.id=c.id
        where e.organization_id=new.organization_id and e.manager_id is not null
      ) select 1 from chain where id=new.id
    ) then raise exception 'employee_cycle' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function private.employee_hierarchy() from public,anon,authenticated;
create trigger employees_check before insert or update on public.employees
  for each row execute function private.employee_hierarchy();

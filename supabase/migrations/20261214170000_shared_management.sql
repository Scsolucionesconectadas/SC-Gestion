-- A second reporting line is optional. The two managers have equal standing.
alter table public.employees
  add column co_manager_id uuid,
  add column pending_username text,
  add column pending_role text,
  add constraint employee_co_manager foreign key (organization_id,co_manager_id)
    references public.employees(organization_id,id),
  add constraint employee_distinct_managers check (co_manager_id is null or
    (active and manager_id is not null and co_manager_id<>manager_id and co_manager_id<>id)),
  add constraint employee_pending_access check (
    (pending_username is null and pending_role is null) or
    (profile_id is null and pending_username is not null and pending_username ~ '^[a-z0-9._-]{2,80}$'
     and pending_role is not null and pending_role in ('commercial','project_manager','accounting','collaborator','viewer')));
comment on column public.employees.pending_username is 'Propuesta interna. No reserva un usuario en Auth ni otorga permisos.';
create unique index employee_pending_login on public.employees(organization_id,pending_username)
  where pending_username is not null;
create index employees_co_reports on public.employees(organization_id,co_manager_id) where co_manager_id is not null;
grant insert(co_manager_id,pending_username,pending_role),update(co_manager_id,pending_username,pending_role)
  on public.employees to authenticated;

create or replace function private.employee_hierarchy() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='UPDATE' then
    new.revision:=old.revision+1;
    new.updated_at:=clock_timestamp();
    if (old.manager_id,old.co_manager_id,old.active) is not distinct from
       (new.manager_id,new.co_manager_id,new.active) then return new; end if;
  end if;
  -- A direct database owner can opt in to a transaction-local initial import for one company.
  -- No API session, including service_role, can select this path. Regular RLS stays in force.
  if not (tg_op='INSERT' and current_user='postgres' and session_user='postgres' and auth.uid() is null
          and coalesce(current_setting('sc.staff_import',true),'')=new.organization_id::text)
     and not (private.has_org_permission(new.organization_id,'employees.view')
          and private.has_org_permission(new.organization_id,'employees.write')) then
    raise exception 'employee_permission' using errcode='42501';
  end if;
  if current_setting('transaction_isolation')='repeatable read' then
    raise exception 'use read committed or serializable' using errcode='40001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text,731));
  if not new.active and exists (select 1 from public.employees e
    where e.organization_id=new.organization_id and (e.manager_id=new.id or e.co_manager_id=new.id)) then
    raise exception 'employee_reassign' using errcode='23514';
  end if;
  if new.manager_id is not null or new.co_manager_id is not null then
    if exists (select from unnest(array[new.manager_id,new.co_manager_id]) as m(id)
      where m.id is not null and not exists (select from public.employees e
        where e.organization_id=new.organization_id and e.id=m.id and e.active)) then
      raise exception 'employee_manager' using errcode='23514';
    end if;
    if exists (
      with recursive chain(id) as (
        select id from unnest(array[new.manager_id,new.co_manager_id]) m(id) where id is not null
        union
        select parent.id from public.employees e join chain c on e.id=c.id
          cross join lateral (values(e.manager_id),(e.co_manager_id)) parent(id)
        where e.organization_id=new.organization_id and parent.id is not null
      ) select 1 from chain where id=new.id
    ) then raise exception 'employee_cycle' using errcode='23514'; end if;
  end if;
  return new;
end $$;

create or replace function private.staff_snapshot(person public.employees) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('job_title',person.job_title,'department',person.department,'active',person.active,
    'department_id',person.department_id,'manager_id',person.manager_id,'co_manager_id',person.co_manager_id,
    'schedule_id',person.schedule_id,'position_id',person.position_id,'title_id',person.title_id,
    'branch_id',person.branch_id,'cost_center_id',person.cost_center_id,'profile_id',person.profile_id,
    'pending_username',person.pending_username,'pending_role',person.pending_role)
$$;

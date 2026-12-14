-- Every shift is local to its organization. Split and overnight shifts are not supported.
alter table public.staff_catalog drop constraint staff_catalog_kind_check,
  add constraint staff_catalog_kind_check check(kind in ('position','title','branch','cost_center','department','schedule')),
  add column weekdays smallint[],
  add column start_time time,
  add column end_time time,
  add constraint department_length check(kind<>'department' or length(label)<=100),
  add constraint schedule_hours check(case when kind='schedule' then
    weekdays is not null and array_ndims(weekdays)=1 and cardinality(weekdays) between 1 and 7
    and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]
    and start_time is not null and end_time is not null and start_time<end_time
    and end_time<time '24:00' and extract(second from start_time)=0 and extract(second from end_time)=0
    else weekdays is null and start_time is null and end_time is null end);
grant insert(weekdays,start_time,end_time),update(weekdays,start_time,end_time) on public.staff_catalog to authenticated;
create function private.normalize_weekdays() returns trigger language plpgsql set search_path='' as $$
begin
  if new.weekdays is not null then
    new.weekdays:=array(select distinct d from unnest(new.weekdays) d order by d);
  end if;
  return new;
end $$;
revoke all on function private.normalize_weekdays() from public,anon,authenticated;
create trigger normalize_weekdays before insert or update of weekdays on public.staff_catalog
  for each row execute function private.normalize_weekdays();

alter table public.employees
  add column department_id uuid,
  add column schedule_id uuid,
  add foreign key (organization_id,department_id) references public.staff_catalog(organization_id,id),
  add foreign key (organization_id,schedule_id) references public.staff_catalog(organization_id,id);
grant insert(department_id,schedule_id),update(department_id,schedule_id) on public.employees to authenticated;

create function private.staff_assignment() returns trigger language plpgsql set search_path='' as $$
declare area text;
begin
  if new.schedule_id is not null and (tg_op='INSERT' or new.schedule_id is distinct from old.schedule_id)
    and not exists(select 1 from public.staff_catalog c where c.id=new.schedule_id
      and c.organization_id=new.organization_id and c.kind='schedule' and c.active) then
    raise exception 'invalid_schedule' using errcode='23514';
  end if;
  if new.department_id is not null then
    select c.label into area from public.staff_catalog c where c.id=new.department_id
      and c.organization_id=new.organization_id and c.kind='department' and
      (c.active or (tg_op='UPDATE' and old.department_id=new.department_id));
    if area is null then raise exception 'invalid_department' using errcode='23514'; end if;
    new.department:=area;
  end if;
  return new;
end $$;
revoke all on function private.staff_assignment() from public,anon,authenticated;
create trigger staff_assignment before insert or update of department,department_id,schedule_id on public.employees
  for each row execute function private.staff_assignment();

create table public.staff_history(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  employee_id uuid not null,
  changed_at timestamptz not null default clock_timestamp(),
  changed_by uuid default auth.uid(),
  before_state jsonb,
  after_state jsonb not null,
  foreign key(organization_id,employee_id) references public.employees(organization_id,id) on delete cascade
);
create index staff_changes_by_employee on public.staff_history(organization_id,employee_id,changed_at desc);
alter table public.staff_history enable row level security;
revoke all on public.staff_history from public,anon,authenticated;
grant select on public.staff_history to authenticated;
create policy staff_history_read on public.staff_history for select to authenticated using(private.manage_records(organization_id));

create function private.staff_snapshot(person public.employees) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('job_title',person.job_title,'department',person.department,'active',person.active,
    'department_id',person.department_id,'manager_id',person.manager_id,'schedule_id',person.schedule_id,
    'position_id',person.position_id,'title_id',person.title_id,'branch_id',person.branch_id,'cost_center_id',person.cost_center_id,
    'profile_id',person.profile_id)
$$;
revoke all on function private.staff_snapshot(public.employees) from public,anon,authenticated;
create function private.record_staff_change() returns trigger language plpgsql security definer set search_path='' as $$
declare prior jsonb; current_state jsonb:=private.staff_snapshot(new);
begin
  if tg_op='UPDATE' then prior:=private.staff_snapshot(old); end if;
  if prior is distinct from current_state then
    insert into public.staff_history(organization_id,employee_id,before_state,after_state)
      values(new.organization_id,new.id,prior,current_state);
  end if;
  return new;
end $$;
revoke all on function private.record_staff_change() from public,anon,authenticated;
create trigger employee_history after insert or update on public.employees
  for each row execute function private.record_staff_change();

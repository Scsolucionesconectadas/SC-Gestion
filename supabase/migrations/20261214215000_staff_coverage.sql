-- Coverage reserves a person, never account permissions.
alter table public.industry_profiles add column coverage_required boolean not null default false;
grant update(coverage_required) on public.industry_profiles to authenticated;

create or replace function private.log_industry() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (not new.pos_enabled or not ('sales'=any(new.modules))) and exists(
    select 1 from public.pos_sessions where organization_id=new.organization_id and closed_at is null
  ) then raise exception 'open_register' using errcode='23514'; end if;
  new.revision:=old.revision+1;
  new.updated_at:=now();
  new.updated_by:=auth.uid();
  insert into public.industry_history(organization_id,revision,sectors,modules,updated_by,updated_at,plan_code,included,preferences)
    values(new.organization_id,new.revision,new.sectors,new.modules,new.updated_by,new.updated_at,new.plan_code,new.included,
      jsonb_build_object('agenda_minutes',new.agenda_minutes,'orders_minutes',new.orders_minutes,
        'stock_minimum',new.stock_minimum,'stock_depot',new.stock_depot,'sales_quantity',new.sales_quantity,
        'pos_register',new.pos_register,'pos_enabled',new.pos_enabled,'purchases_enabled',new.purchases_enabled,
        'purchase_days',new.purchase_days,'purchase_offers',new.purchase_offers,
        'paused_modules',new.paused_modules,'excluded_modules',new.excluded_modules,
        'contact_city',new.contact_city,'task_priority',new.task_priority,'project_priority',new.project_priority,
        'document_category',new.document_category,'payment_days',new.payment_days,
        'ticket_priority',new.ticket_priority,'mail_signature',new.mail_signature,'report_limit',new.report_limit,
        'meeting_minutes',new.meeting_minutes,'agenda_open',new.agenda_open,'agenda_close',new.agenda_close,
        'coverage_required',new.coverage_required,
        'margin_goal',new.margin_goal,'renewal_notice',new.renewal_notice,'usage_notice',new.usage_notice,
        'agenda_days',new.agenda_days,'agenda_people',new.agenda_people,'agenda_rooms',new.agenda_rooms,'order_review',new.order_review));
  return new;
end $$;
create or replace trigger log_industry before update of sectors,modules,included,
  paused_modules,excluded_modules,contact_city,task_priority,project_priority,document_category,
  payment_days,ticket_priority,mail_signature,report_limit,meeting_minutes,
  coverage_required,margin_goal,renewal_notice,usage_notice,agenda_open,agenda_close,agenda_days,agenda_people,agenda_rooms,order_review,
  agenda_minutes,orders_minutes,stock_minimum,stock_depot,sales_quantity,
  pos_register,pos_enabled,purchases_enabled,purchase_days,purchase_offers on public.industry_profiles
  for each row execute function private.log_industry();

alter table public.staff_days
  add column replacement_id uuid,
  add column coverage_by uuid,
  add column coverage_at timestamptz,
  add foreign key(organization_id,replacement_id) references public.employees(organization_id,id),
  add check(replacement_id is null or (replacement_id<>employee_id and kind<>'attendance')),
  add constraint staff_coverage_slot exclude using gist
    (organization_id with =,replacement_id with =,daterange(starts_on,ends_on,'[]') with &&)
    where (status<>'rejected' and replacement_id is not null);
create index staff_days_replacement on public.staff_days(organization_id,replacement_id,ends_on)
  where replacement_id is not null;
grant insert(replacement_id),update(replacement_id) on public.staff_days to authenticated;

create or replace function private.staff_record_check() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.employees e where e.organization_id=new.organization_id and e.id=new.employee_id and e.active) then
    raise exception 'inactive_employee' using errcode='23514';
  end if;
  if tg_table_name='staff_files' then
    if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
    return new;
  end if;
  if tg_op='UPDATE' then
    -- Changing the substitute must preserve the original decision and its author.
    if old.status='approved' and new.status='approved' and old.kind<>'attendance'
       and new.replacement_id is distinct from old.replacement_id and old.ends_on>=
       (select (now() at time zone o.timezone)::date from public.organizations o where o.id=old.organization_id)
      then return new; end if;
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

create function private.staff_coverage_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  headcount integer;
begin
  if not private.manage_records(new.organization_id) then
    raise exception 'records_required' using errcode='42501';
  end if;
  if new.kind='attendance' or new.status='rejected' then return new; end if;
  -- Serialize both directions of an absence/coverage collision, including archive operations.
  perform e.id from public.employees e where e.organization_id=new.organization_id
    and e.id in (new.employee_id,new.replacement_id) and e.active order by e.id for update;
  get diagnostics headcount = row_count;
  if headcount<>(case when new.replacement_id is null then 1 else 2 end) then
    raise exception 'invalid_replacement' using errcode='23514';
  end if;
  if new.status='approved' and new.replacement_id is null and exists(
    select from public.industry_profiles where organization_id=new.organization_id and coverage_required)
    then raise exception 'coverage_required' using errcode='23514'; end if;
  if exists(select from public.staff_days d where d.organization_id=new.organization_id
    and d.id<>new.id and d.status<>'rejected' and d.kind<>'attendance'
    and d.starts_on<=new.ends_on and d.ends_on>=new.starts_on
    and (d.employee_id=new.replacement_id or d.replacement_id=new.employee_id or d.replacement_id=new.replacement_id))
    then raise exception 'coverage_conflict' using errcode='23P01'; end if;
  if (tg_op='INSERT' and new.replacement_id is not null)
    or (tg_op='UPDATE' and new.replacement_id is distinct from old.replacement_id) then
    new.coverage_by:=auth.uid();
    new.coverage_at:=clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function private.staff_coverage_guard() from public,anon,authenticated;
create trigger staff_days_coverage before insert or update on public.staff_days
  for each row execute function private.staff_coverage_guard();

create function private.staff_archive_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from public.staff_days d join public.organizations o on o.id=d.organization_id
    where d.organization_id=old.organization_id and d.status<>'rejected'
      and ((d.replacement_id=old.id and d.ends_on>=(now() at time zone o.timezone)::date)
        or (d.employee_id=old.id and d.status='pending'))) then
    raise exception 'open_coverage' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.staff_archive_guard() from public,anon,authenticated;
create trigger staff_coverage_archive before update of active on public.employees
  for each row when (old.active and not new.active) execute function private.staff_archive_guard();

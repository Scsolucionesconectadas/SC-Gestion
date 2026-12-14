-- Legacy entries start pending. Existing grants allow inserts of work fields only.
alter table public.project_time_entries
  add column review_state text not null default 'pending' check (review_state in ('pending','returned','approved')),
  add column review_history jsonb not null default '[]' check (jsonb_typeof(review_history)='array');

create function private.review_project_time(
  company uuid, entry_id uuid, expected_revision integer, decision text,
  reason text, corrected_hours numeric, corrected_date date, corrected_note text
) returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  item public.project_time_entries;
  next_state text;
  event jsonb;
begin
  if actor is null or private.has_org_permission(company,'projects.view') is not true then
    raise exception 'time_access' using errcode='42501';
  end if;
  select * into item from public.project_time_entries
    where organization_id=company and id=entry_id for update;
  if not found then raise exception 'time_access' using errcode='42501'; end if;
  if expected_revision is distinct from jsonb_array_length(item.review_history)
     or item.review_state='approved' then
    raise exception 'time_stale' using errcode='40001';
  end if;
  event:=jsonb_build_object('actor',actor,'at',clock_timestamp(),'action',decision);
  if decision='resubmit' and item.review_state='returned' then
    if actor<>item.user_id or not (
      private.has_org_permission(company,'projects.write') is true or
      private.has_org_permission(company,'tasks.write') is true
    ) then raise exception 'time_access' using errcode='42501'; end if;
    if corrected_hours is null or corrected_hours<=0 or corrected_hours>24
      or round(corrected_hours,2)<>corrected_hours or corrected_date is null or not isfinite(corrected_date)
      or length(trim(coalesce(corrected_note,''))) not between 1 and 500 then
      raise exception 'time_invalid' using errcode='23514';
    end if;
    event:=event||jsonb_build_object('hours',item.hours,'work_date',item.work_date,'note',item.note);
    item.hours:=corrected_hours;
    item.work_date:=corrected_date;
    item.note:=trim(corrected_note);
    next_state:='pending';
  elsif decision in ('approve','return') and item.review_state='pending' then
    if private.has_org_permission(company,'projects.write') is not true or
       (actor=item.user_id and not exists(
         select 1 from public.memberships where organization_id=company and user_id=actor and role='owner' and active
       )) then raise exception 'time_access' using errcode='42501'; end if;
    if decision='return' then
      if length(trim(coalesce(reason,''))) not between 3 and 300 then
        raise exception 'time_reason' using errcode='23514';
      end if;
      event:=event||jsonb_build_object('reason',trim(reason));
      next_state:='returned';
    else
      next_state:='approved';
    end if;
  else
    raise exception 'time_transition' using errcode='23514';
  end if;
  update public.project_time_entries set hours=item.hours,work_date=item.work_date,note=item.note,
    review_state=next_state,review_history=item.review_history||jsonb_build_array(event)
    where id=item.id and organization_id=company;
end $$;

create function public.review_project_time(
  company uuid, entry_id uuid, expected_revision integer, decision text,
  reason text default null, corrected_hours numeric default null, corrected_date date default null, corrected_note text default null
) returns void language sql security invoker set search_path='' as $$
  select private.review_project_time(company,entry_id,expected_revision,decision,reason,corrected_hours,corrected_date,corrected_note)
$$;
revoke all on function private.review_project_time(uuid,uuid,integer,text,text,numeric,date,text),
  public.review_project_time(uuid,uuid,integer,text,text,numeric,date,text) from public,anon;
grant execute on function private.review_project_time(uuid,uuid,integer,text,text,numeric,date,text),
  public.review_project_time(uuid,uuid,integer,text,text,numeric,date,text) to authenticated;

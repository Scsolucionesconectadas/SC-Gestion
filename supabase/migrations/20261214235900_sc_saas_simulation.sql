-- SC's commercial rehearsal. No write path to memberships, entitlements or customer billing.
create table private.sc_saas_events(
  home uuid not null references public.organizations(id) on delete cascade,
  account uuid not null references public.organizations(id) on delete cascade,
  revision integer not null check(revision>0),
  primary key(home,account,revision),
  request_id uuid not null,
  unique(home,account,request_id),
  actor uuid not null,
  recorded_at timestamptz not null default now(),
  day date not null,
  action text not null check(action in ('trial','activate','renew','fail','retry','support','cancel')),
  details jsonb not null,
  snapshot jsonb not null,
  check(home<>account)
);
alter table private.sc_saas_events enable row level security;
revoke all on private.sc_saas_events from public,anon,authenticated;
create index sc_saas_as_of on private.sc_saas_events(home,account,day desc,revision desc);

-- One snapshot per company. The retention cohort is measured at the start of the selected month.
create function private.sc_saas_summary(as_of date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare origin uuid:=private.sc_operator_home(); first_day date:=date_trunc('month',as_of::timestamp)::date;
begin
  if origin is null then raise exception 'operator_required' using errcode='42501'; end if;
  if as_of is null or as_of not between date '2000-01-01' and date '2100-12-31' then
    raise exception 'invalid_day' using errcode='23514';
  end if;
  return (
    with latest as (
      select distinct on (account) account,revision,day,snapshot
      from private.sc_saas_events where home=origin and day<=as_of
      order by account,day desc,revision desc
    ), opening as (
      select distinct on (account) account,snapshot from private.sc_saas_events
      where home=origin and day<first_day order by account,day desc,revision desc
    ), totals as (
      select account,max(day) as last_day,
        sum((details->>'cost')::numeric) filter(where day>=first_day) as cost,
        sum((details->>'amount')::numeric) filter(where day>=first_day) as paid,
        count(*) filter(where day>=first_day and action='cancel') as cancellations
      from private.sc_saas_events where home=origin group by account
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'account',t.account,'latest',t.last_day,'revision',coalesce(l.revision,0),
      'day',l.day,'terms',l.snapshot,'collected',coalesce(t.paid,0),'cost',coalesce(t.cost,0),
      'cancellations',t.cancellations,'starting',coalesce(o.snapshot->>'state'='active'
        and (o.snapshot->>'due')::date>=first_day,false),
      'continuous',o.snapshot->>'start_id'=l.snapshot->>'start_id'
    ) order by t.account),'[]'::jsonb)
    from totals t left join latest l using(account) left join opening o using(account)
  );
end $$;

create function private.sc_saas_history(target uuid, before_rev integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare origin uuid:=private.sc_operator_home();
begin
  if origin is null or target is null or target=origin then
    raise exception 'operator_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(e) order by revision desc),'[]'::jsonb) from (
    select revision,day,action,details,snapshot from private.sc_saas_events
    where home=origin and account=target and revision<before_rev order by revision desc limit 50
  ) e);
end $$;

create function private.sc_saas_apply(target uuid, expected_revision integer, request_id uuid, on_day date,
  operation text, params jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare
  origin uuid:=private.sc_operator_home();
  prev private.sc_saas_events;
  prior private.sc_saas_events;
  terms jsonb; state text; due date; features text[]; enabled text[];
  price numeric; seats integer; days integer; users integer;
  cost numeric; cycle date; info jsonb:='{}';
begin
  if origin is null or target is null or target=origin then
    raise exception 'operator_required' using errcode='42501';
  end if;
  if on_day is null or on_day not between date '2000-01-01' and date '2100-12-31'
    or request_id is null or expected_revision is null or operation is null
    or jsonb_typeof(params) is distinct from 'object' or pg_column_size(params)>2000 then
    raise exception 'invalid_request' using errcode='23514';
  end if;
  -- Serialize even the first event. The lock is transaction-scoped and confined to this rehearsal.
  perform pg_advisory_xact_lock(hashtextextended('saas-sim:'||origin::text||target::text,0));
  select * into prior from private.sc_saas_events e
    where home=origin and account=target and e.request_id=sc_saas_apply.request_id;
  if found then
    if prior.action=operation and prior.day=on_day and prior.revision=expected_revision+1
       and prior.details->'input'=params then return prior.revision; end if;
    raise exception 'request_conflict' using errcode='40001';
  end if;
  select * into prev from private.sc_saas_events
    where home=origin and account=target order by revision desc limit 1;
  if expected_revision<>coalesce(prev.revision,0) or on_day<prev.day then
    raise exception 'stale_simulation' using errcode='40001';
  end if;
  select p.modules into enabled from public.organizations o
    join public.industry_profiles p on p.organization_id=o.id where o.id=target and o.status<>'archived';
  if not found then raise exception 'account_unavailable' using errcode='42501'; end if;
  terms:=prev.snapshot;
  state:=coalesce(terms->>'state','none');
  due:=(terms->>'due')::date;
  if operation='trial' then
    if state not in ('none','closed') or params-array['plan','fee','currency','seats','days']<>'{}'
       or not (params ?& array['plan','fee','currency','seats','days'])
       or coalesce(params->>'currency','') not in ('ARS','USD')
       or coalesce(params->>'fee','')!~'^[0-9]{1,9}([.][0-9]{1,2})?$'
       or coalesce(params->>'seats','')!~'^[0-9]{1,6}$'
       or coalesce(params->>'days','')!~'^[0-9]{1,2}$' then
      raise exception 'invalid_terms' using errcode='23514';
    end if;
    days:=(params->>'days')::integer; price:=(params->>'fee')::numeric; seats:=(params->>'seats')::integer;
    if days not between 1 and 90 or price<=0 or seats not between 1 and 100000 or exists(
      select from private.sc_saas_events e where e.home=origin and e.account=target
        and e.snapshot->>'currency'<>params->>'currency'
    ) then raise exception 'invalid_terms' using errcode='23514'; end if;
    terms:=jsonb_build_object('plan',params->>'plan','fee',price,'currency',params->>'currency',
      'seats',seats,'start_id',request_id,'started',on_day,'due',on_day+days,'state','trial');
  elsif state in ('none','closed') then
    raise exception 'inactive_simulation' using errcode='23514';
  elsif operation in ('activate','renew','retry','fail') then
    if not ((operation='activate' and state='trial') or
      (operation='renew' and state='active' and on_day>=due) or
      (operation='fail' and state in ('active','late') and on_day>=due) or
      (operation='retry' and state='late')) then
      raise exception 'wrong_period' using errcode='23514';
    end if;
    if operation='fail' then
      if params<>'{}' then raise exception 'invalid_request' using errcode='23514'; end if;
      terms:=terms||jsonb_build_object('state','late');
    else
      price:=(terms->>'fee')::numeric;
      if params<>jsonb_build_object('confirm',true,'fee',price,'currency',terms->>'currency') then
        raise exception 'confirm_exact_amount' using errcode='23514';
      end if;
      cycle:=case when operation='activate' or on_day>due then on_day else (terms->>'anchor')::date end;
      due:=(date_trunc('month',on_day::timestamp)+interval '1 month')::date;
      due:=least((due+interval '1 month')::date-1,due+extract(day from cycle)::integer-1);
      terms:=terms||jsonb_build_object('state','active','due',due,'anchor',cycle,
        'activated',coalesce((terms->>'activated')::date,on_day));
      info:=jsonb_build_object('amount',price);
    end if;
  elsif operation='support' then
    if params-array['minutes','hourly']<>'{}' or coalesce(params->>'minutes','')!~'^[0-9]{1,4}$'
      or coalesce(params->>'hourly','')!~'^[0-9]{1,9}([.][0-9]{1,2})?$'
      or (params->>'minutes')::integer not between 1 and 1440 or (params->>'hourly')::numeric<=0 then
      raise exception 'invalid_time' using errcode='23514';
    end if;
    cost:=round((params->>'minutes')::numeric*(params->>'hourly')::numeric/60,2);
    info:=jsonb_build_object('cost',cost);
  elsif operation='cancel' then
    if params<>'{"confirm":true}' then raise exception 'confirm_cancel' using errcode='23514'; end if;
    terms:=terms||jsonb_build_object('state','closed','closed',on_day);
  else raise exception 'unknown_action' using errcode='23514';
  end if;
  if operation in ('trial','activate','renew','retry') then
    features:=case terms->>'plan' when 'base' then '{}'::text[] when 'services' then array['agenda','orders']
      when 'retail' then array['stock','sales'] when 'complete' then array['agenda','orders','stock','sales'] end;
    select count(*) into users from public.memberships where organization_id=target and active;
    if features is null or not (enabled <@ features) or users>(terms->>'seats')::integer then
      raise exception 'review_plan_and_seats' using errcode='23514';
    end if;
  end if;
  insert into private.sc_saas_events(home,account,revision,request_id,actor,day,action,details,snapshot)
    values(origin,target,expected_revision+1,request_id,auth.uid(),on_day,operation,info||jsonb_build_object('input',params),terms);
  return expected_revision+1;
end $$;

create function public.sc_saas_summary(as_of date) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.sc_saas_summary(as_of)
$$;
revoke all on function private.sc_saas_summary(date),public.sc_saas_summary(date) from public,anon;
grant execute on function private.sc_saas_summary(date),public.sc_saas_summary(date) to authenticated;

create function public.sc_saas_history(target uuid, before_rev integer) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.sc_saas_history(target,before_rev)
$$;
revoke all on function private.sc_saas_history(uuid,integer),public.sc_saas_history(uuid,integer) from public,anon;
grant execute on function private.sc_saas_history(uuid,integer),public.sc_saas_history(uuid,integer) to authenticated;

create function public.sc_saas_apply(target uuid, expected_revision integer, request_id uuid, on_day date, operation text, params jsonb) returns integer
language sql security invoker set search_path='' as $$
  select private.sc_saas_apply(target,expected_revision,request_id,on_day,operation,params)
$$;
revoke all on function private.sc_saas_apply(uuid,integer,uuid,date,text,jsonb),public.sc_saas_apply(uuid,integer,uuid,date,text,jsonb) from public,anon;
grant execute on function private.sc_saas_apply(uuid,integer,uuid,date,text,jsonb),public.sc_saas_apply(uuid,integer,uuid,date,text,jsonb) to authenticated;

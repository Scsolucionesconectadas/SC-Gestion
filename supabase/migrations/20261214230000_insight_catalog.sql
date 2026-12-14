-- Only typed keys and counters are retained. No questions, customer identifiers or returned rows.
create table private.insight_rules(
  organization_id uuid not null references public.organizations(id) on delete cascade,
  topic text not null,
  period_days integer not null check(period_days in (0,7,30,90)),
  minimum integer not null check(minimum between 1 and 10000),
  effect text not null check(effect in ('off','highlight','expand')),
  revision integer not null default 1,
  updated_by uuid not null,
  updated_at timestamptz not null default now(),
  primary key(organization_id,topic)
);
create table private.insight_events(
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor uuid not null,
  topic text not null,
  operation text not null check(operation in ('help','report','preview','save')),
  period_days integer not null,
  page_no integer not null,
  matches bigint,
  effect text,
  happened_at timestamptz not null default clock_timestamp()
);
create index insight_recent on private.insight_events(organization_id,actor,topic,happened_at desc,id desc);
create index insight_rate on private.insight_events(organization_id,actor,happened_at desc);
alter table private.insight_rules enable row level security;
alter table private.insight_events enable row level security;
revoke all on private.insight_rules,private.insight_events from public,anon,authenticated;

-- A report never grants permission to its underlying module.
create function private.insight_allowed(org uuid,subject text,op text)
returns boolean language sql stable security definer set search_path='' as $$
  select private.portal_auth_ready() and
    (op='help' or private.has_org_permission(org,'reports.view')) and
    (op not in ('save','preview') or private.has_org_role(org,array['owner'])) and
    case subject
      when 'tasks' then private.has_org_permission(org,'tasks.view')
      when 'follow' then private.has_org_permission(org,'crm.view')
      when 'today' then private.has_org_permission(org,'crm.view')
      when 'clients' then private.has_org_permission(org,'clients.view')
      when 'quotes' then private.has_org_permission(org,'quotes.view')
      when 'billing' then private.has_org_permission(org,'billing.view')
      when 'stock' then private.module_access(org,'stock')
      when 'agenda' then private.module_access(org,'agenda')
      when 'orders' then private.module_access(org,'orders')
      else false
    end
$$;

-- Runs with the caller's RLS. Never interpolate a filter, relation or expression.
create function private.insight_rows(org uuid,subject text)
returns table(record_id uuid,title text,detail text,ref_date date,currency text,amount numeric)
language plpgsql stable security invoker set search_path='' as $$
declare zone_name text; local_day date;
begin
  if not private.insight_allowed(org,subject,'help') then
    raise exception 'insight_denied' using errcode='42501';
  end if;
  select coalesce(o.timezone,'America/Argentina/Buenos_Aires') into strict zone_name
    from public.organizations o where o.id=org;
  local_day:=(now() at time zone zone_name)::date;
  case
  when subject='tasks' then
    return query select t.id,t.title,case when t.status='pendiente' then 'Pendiente' else 'En progreso' end,
      (t.due_at at time zone zone_name)::date,null::text,null::numeric
      from public.tasks t where t.organization_id=org and t.assigned_to=auth.uid()
        and t.status in ('pendiente','en_progreso');
  when subject in ('follow','today') then
    return query select p.id,p.business_name,coalesce(nullif(p.next_action,''),s.label),
      p.next_followup,null::text,null::numeric from public.prospects p
      join public.pipeline_stages s on s.organization_id=p.organization_id and s.stage_key=p.status
      where p.organization_id=org and p.owner_id=auth.uid() and s.stage_type='open'
        and (p.next_followup<local_day or (subject='today' and p.next_followup=local_day));
  when subject='clients' then
    return query select c.id,c.business_name,coalesce(nullif(c.city,''),'Cliente activo'),
      (c.created_at at time zone zone_name)::date,null::text,null::numeric
      from public.clients c where c.organization_id=org and c.status='active' and c.merged_into_id is null;
  when subject='quotes' then
    return query select q.id,coalesce(nullif(q.project_name,''),q.title),coalesce(q.document_code,'Enviado'),
      (q.sent_at at time zone zone_name)::date,q.currency,q.amount
      from public.proposals q where q.organization_id=org and q.status='enviada';
  when subject='billing' then
    return query select b.id,coalesce(c.business_name,b.internal_number,'Comprobante'),
      concat_ws(' · ',b.internal_number,case when b.due_date<local_day then 'Vencido' else 'Saldo pendiente' end),
      b.issue_date,b.currency,(b.total-coalesce(pay.paid,0))::numeric
      from public.invoices b left join public.clients c on c.organization_id=b.organization_id and c.id=b.client_id
      left join (select p.invoice_id,p.currency as unit,sum(p.amount) as paid from public.payments p
        where p.organization_id=org group by p.invoice_id,p.currency) pay on pay.invoice_id=b.id and pay.unit=b.currency
      where b.organization_id=org and not b.is_fiscal and b.document_type in ('invoice','debit_note')
        and b.status in ('issued','overdue','partially_paid') and b.total>coalesce(pay.paid,0);
  when subject='stock' then
    return query select i.id,i.name,concat_ws(' · ',i.sku,nullif(i.lot,''),i.units||' u. / mínimo '||i.minimum),
      (i.created_at at time zone zone_name)::date,null::text,null::numeric
      from public.stock_items i where i.organization_id=org and i.units<=i.minimum;
  when subject in ('agenda','orders') then
    -- No clinical notes, appointment titles or patient identity in the assistant.
    return query select j.id,case when subject='agenda' then 'Turno por confirmar' else 'Orden lista' end,
      to_char(j.starts_at,'HH24:MI')||' · '||j.minutes||' min',j.starts_at::date,null::text,null::numeric
      from public.service_jobs j where j.organization_id=org and j.kind=subject and not j.blocked
      and j.status=case when subject='agenda' then 'new' else 'ready' end;
  else raise exception 'insight_denied' using errcode='42501';
  end case;
end $$;

-- Serialize concurrent requests for this actor only, before reading the source tables.
create function private.insight_check_limit(org uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid();
begin
  if actor_id is null then raise exception 'insight_denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(org::text||actor_id::text,13));
  if (select count(*) from private.insight_events where organization_id=org and actor=actor_id
    and happened_at>clock_timestamp()-interval '1 minute')>=60 then
    raise exception 'insight_limit'; end if;
end $$;

-- The privileged helper can only read/write the private settings and the caller's own audit trail.
create function private.insight_control(org uuid,subject text,op text,span integer,idx integer,
  threshold integer,behavior text,expected integer,found_count bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); rule private.insight_rules; fired text; settings jsonb;
begin
  if op is null or op not in ('help','report','history','save','preview')
    or not private.insight_allowed(org,subject,op) then
    raise exception 'insight_denied' using errcode='42501'; end if;
  if span is null or span not in (0,7,30,90) or idx is null or idx not between 0 and 199
     or (op='help' and span<>0) or (op in ('preview','save') and
       (threshold is null or threshold not between 1 and 10000 or behavior is null or behavior not in ('off','highlight','expand'))) then
    raise exception 'insight_invalid' using errcode='22023'; end if;
  if op='history' then
    return (select coalesce(jsonb_agg(jsonb_build_object('at',e.happened_at,'operation',e.operation,
      'period',e.period_days,'page',e.page_no,'total',e.matches,'effect',e.effect) order by e.happened_at desc,e.id desc),'[]'::jsonb)
      from (select * from private.insight_events where organization_id=org and actor=actor_id and topic=subject
        order by happened_at desc,id desc limit 20) e);
  end if;
  if op='save' then
    perform pg_advisory_xact_lock(hashtextextended(org::text||subject,13));
  end if;
  select * into rule from private.insight_rules where organization_id=org and topic=subject;
  if op in ('preview','save') then
    if coalesce(rule.revision,0) is distinct from expected then
      raise exception 'stale_rule' using errcode='40001'; end if;
    if op='save' then
      insert into private.insight_rules as r(organization_id,topic,period_days,minimum,effect,updated_by)
        values(org,subject,span,threshold,behavior,actor_id)
        on conflict(organization_id,topic) do update set period_days=excluded.period_days,minimum=excluded.minimum,
          effect=excluded.effect,revision=r.revision+1,updated_by=actor_id,updated_at=clock_timestamp()
        returning * into rule;
    else
      rule.period_days:=span;rule.minimum:=threshold;rule.effect:=behavior;
    end if;
  end if;
  if op<>'help' then
    settings:=jsonb_build_object('period',coalesce(rule.period_days,0),'minimum',coalesce(rule.minimum,1),
      'effect',coalesce(rule.effect,'off'),'revision',coalesce(rule.revision,0));
    if span=rule.period_days and found_count>=rule.minimum and rule.effect<>'off' then fired:=rule.effect; end if;
  end if;
  insert into private.insight_events(organization_id,actor,topic,operation,period_days,page_no,matches,effect)
    values(org,actor_id,subject,op,span,idx,found_count,fired);
  return jsonb_build_object('rule',settings,'effect',fired);
end $$;

create function public.company_insight(org uuid,subject text,op text default 'help',
  span integer default 0,idx integer default 0,threshold integer default null,
  behavior text default null,expected integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare cutoff date; result jsonb;
begin
  if op is null or op not in ('help','report','history','save','preview')
    or private.insight_allowed(org,subject,op) is not true then
    raise exception 'insight_denied' using errcode='42501'; end if;
  if span is null or span not in (0,7,30,90) or idx is null or idx not between 0 and 199
    or (op='help' and span<>0) then
    raise exception 'insight_invalid' using errcode='22023'; end if;
  if op='history' then
    return private.insight_control(org,subject,op,span,idx,null,null,null,null);
  end if;
  perform private.insight_check_limit(org);
  select (now() at time zone coalesce(o.timezone,'America/Argentina/Buenos_Aires'))::date
    into strict cutoff from public.organizations o where o.id=org;
  with src as materialized (select * from private.insight_rows(org,subject)),
    filtered as materialized (select * from src where span=0 or ref_date between cutoff-span+1 and cutoff),
    part as (select * from filtered order by ref_date,record_id limit 6 offset idx*6)
  select jsonb_build_object('total',(select count(*) from filtered),
    'previous',case when span>0 then (select count(*) from src where ref_date between cutoff-2*span+1 and cutoff-span) end,
    'undated',(select count(*) from src where ref_date is null),'day',cutoff,
    'money',coalesce((select jsonb_object_agg(unit,n) from
      (select currency unit,sum(amount) n from filtered where amount is not null and currency is not null group by currency) totals),'{}'::jsonb),
    'rows',coalesce((select jsonb_agg(to_jsonb(part) order by ref_date,record_id) from part),'[]'::jsonb))
  into result;
  return result||private.insight_control(org,subject,op,span,idx,threshold,behavior,expected,(result->>'total')::bigint);
end $$;

revoke all on function private.insight_check_limit(uuid) from public,anon;
grant execute on function private.insight_check_limit(uuid) to authenticated;
revoke all on function private.insight_rows(uuid,text) from public,anon;
grant execute on function private.insight_rows(uuid,text) to authenticated;
revoke all on function private.insight_allowed(uuid,text,text) from public,anon;
grant execute on function private.insight_allowed(uuid,text,text) to authenticated;
revoke all on function private.insight_control(uuid,text,text,integer,integer,integer,text,integer,bigint) from public,anon;
grant execute on function private.insight_control(uuid,text,text,integer,integer,integer,text,integer,bigint) to authenticated;
revoke all on function public.company_insight(uuid,text,text,integer,integer,integer,text,integer) from public,anon;
grant execute on function public.company_insight(uuid,text,text,integer,integer,integer,text,integer) to authenticated;

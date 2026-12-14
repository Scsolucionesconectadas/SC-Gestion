-- Local wall time, as in service_jobs. Empty rosters preserve free entry for existing companies.
alter table public.industry_profiles
  add column agenda_open int not null default 0 check(agenda_open between 0 and 23),
  add column agenda_close int not null default 24 check(agenda_close between 1 and 24 and agenda_close>agenda_open),
  add column agenda_days text not null default '7' check(agenda_days in ('5','6','7')),
  add column agenda_people text not null default '' check(length(agenda_people)<=1600),
  add column agenda_rooms text not null default '' check(length(agenda_rooms)<=1600),
  add column order_review text not null default 'optional' check(order_review in ('optional','required'));
grant update(agenda_open,agenda_close,agenda_days,agenda_people,agenda_rooms,order_review) on public.industry_profiles to authenticated;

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
        'agenda_days',new.agenda_days,'agenda_people',new.agenda_people,'agenda_rooms',new.agenda_rooms,'order_review',new.order_review));
  return new;
end $$;
create or replace trigger log_industry before update of sectors,modules,included,
  paused_modules,excluded_modules,contact_city,task_priority,project_priority,document_category,
  payment_days,ticket_priority,mail_signature,report_limit,meeting_minutes,
  agenda_open,agenda_close,agenda_days,agenda_people,agenda_rooms,order_review,
  agenda_minutes,orders_minutes,stock_minimum,stock_depot,sales_quantity,
  pos_register,pos_enabled,purchases_enabled,purchase_days,purchase_offers on public.industry_profiles
  for each row execute function private.log_industry();

alter table public.service_jobs
  alter column client_id drop not null, alter column resource drop not null,
  add column professional text check(length(trim(professional)) between 1 and 64),
  add column missed boolean not null default false,
  add column blocked boolean not null default false,
  add column approval text not null default 'none' check(approval in ('none','pending','approved','declined')),
  add column decided_at timestamptz,
  add column decided_by uuid references public.profiles,
  add column revision integer not null default 0,
  add constraint job_target check(
    (not blocked and client_id is not null and resource is not null)
    or (blocked and kind='agenda' and client_id is null and num_nonnulls(resource,professional)=1)),
  add constraint job_professional_time exclude using gist (
    organization_id with =, (lower(trim(professional))) with =,
    (tsrange(starts_at,starts_at+minutes*interval '1 minute','[)')) with &&
  ) where (kind='agenda' and status <> 'cancelled' and professional is not null);

grant insert(blocked,professional,approval),update(missed,resource,professional,starts_at,minutes) on public.service_jobs to authenticated;
alter policy jobs_new on public.service_jobs with check(
  private.module_access(organization_id,kind,true) and status='new' and
  (blocked or exists(select 1 from public.clients c where c.id=client_id and c.organization_id=service_jobs.organization_id and c.status='active')));

create function private.schedule_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare cfg public.industry_profiles;
begin
  if tg_op='UPDATE' then
    if new.missed<>old.missed and not (new.missed and old.kind='agenda' and old.status='confirmed' and new.status='cancelled') then
      raise exception 'invalid_absence' using errcode='23514'; end if;
    new.revision:=old.revision+1;
    new.updated_at:=clock_timestamp();
    if new.status is distinct from old.status then
      if old.blocked and new.status<>'cancelled' or
        (old.kind='orders' and new.status='started' and old.approval not in ('none','approved')) then
        raise exception 'approval_required' using errcode='23514';
      end if;
    end if;
    if (new.resource,new.professional,new.starts_at,new.minutes) is not distinct from
       (old.resource,old.professional,old.starts_at,old.minutes) then return new; end if;
    if old.kind<>'agenda' or old.status not in ('new','confirmed') or old.status<>new.status then
      raise exception 'job_changed' using errcode='40001';
    end if;
  end if;
  select * into strict cfg from public.industry_profiles where organization_id=new.organization_id;
  if new.kind='orders' then
    if new.approval not in ('pending','none') or new.professional is not null then
      raise exception 'invalid_order' using errcode='23514'; end if;
    if cfg.order_review='required' then new.approval:='pending'; end if;
    return new;
  end if;
  if new.approval<>'none' then raise exception 'invalid_order' using errcode='23514'; end if;
  new.professional:=nullif(trim(regexp_replace(new.professional,'[[:space:]]+',' ','g')),'');
  new.resource:=trim(regexp_replace(new.resource,'[[:space:]]+',' ','g'));
  if new.blocked then new.title:='No disponible'; end if;
  if (cfg.agenda_people<>'' and (not new.blocked or new.professional is not null)
       and not exists(select 1 from unnest(string_to_array(cfg.agenda_people,',')) v where lower(trim(v))=lower(new.professional)))
    or (cfg.agenda_rooms<>'' and new.resource is not null
       and not exists(select 1 from unnest(string_to_array(cfg.agenda_rooms,',')) v where lower(trim(v))=lower(new.resource))) then
    raise exception 'unknown_schedule' using errcode='23514';
  end if;
  if not new.blocked and (extract(isodow from new.starts_at)>cfg.agenda_days::integer
    or new.starts_at<date_trunc('day',new.starts_at)+cfg.agenda_open*interval '1 hour'
    or new.starts_at+new.minutes*interval '1 minute'>date_trunc('day',new.starts_at)+cfg.agenda_close*interval '1 hour') then
    raise exception 'outside_schedule' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.schedule_guard() from public,anon,authenticated;
create trigger schedule_guard before insert or update on public.service_jobs for each row execute function private.schedule_guard();

-- One responsible team member per warehouse label, regardless of case.
create table public.depot_leads(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  depot text not null check(length(trim(depot)) between 1 and 60),
  user_id uuid not null,
  foreign key(organization_id,user_id) references public.memberships(organization_id,user_id) on delete cascade
);
create unique index depot_unique on public.depot_leads(organization_id,lower(trim(depot)));
create index depot_member on public.depot_leads(organization_id,user_id);
alter table public.depot_leads enable row level security;
revoke all on public.depot_leads from anon,public,authenticated;
grant select,insert(organization_id,depot,user_id),update(user_id),delete on public.depot_leads to authenticated;
create policy leads_read on public.depot_leads for select to authenticated using(private.module_access(organization_id,'stock'));
create policy leads_manage on public.depot_leads for all to authenticated using(
  private.has_org_role(organization_id,array['owner']) and private.module_access(organization_id,'stock',true))
with check(private.has_org_role(organization_id,array['owner']) and private.module_access(organization_id,'stock',true)
  and exists(select 1 from public.memberships m where m.organization_id=depot_leads.organization_id and m.user_id=depot_leads.user_id and m.active));

-- A previous read-only grant never acquires approval rights automatically.
alter table private.portal_access drop constraint portal_access_sections_check,
  add constraint portal_access_sections_check check(cardinality(sections) between 1 and 5
    and sections <@ array['projects','quotes','billing','support','orders']::text[]);
create or replace function private.manage_client_portal(team uuid,customer uuid,operation text,expected uuid,
  recipient text,features text[],days integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare person public.clients; previous private.portal_access; account uuid;
begin
  if not private.has_org_role(team,array['owner']) or not private.portal_auth_ready() then
    raise exception 'owner_required' using errcode='42501';
  end if;
  select * into person from public.clients
    where id=customer and organization_id=team for update;
  if not found or person.status<>'active' or person.merged_into_id is not null then
    raise exception 'invalid_client' using errcode='42501';
  end if;
  select * into previous from private.portal_access where client_id=customer and revoked_at is null;
  if operation in ('grant','revoke') then
    if previous.id is distinct from expected then
      raise exception 'stale_grant' using errcode='40001';
    end if;
    if operation='grant' then
      if days is null or days not in (7,30,90) or features is null
         or cardinality(features) not between 1 and 5 or array_ndims(features)<>1
         or not (features <@ array['projects','quotes','billing','support','orders']::text[])
         or cardinality(features)<>(select count(distinct f) from unnest(features) f)
         or nullif(lower(trim(recipient)),'') is null or lower(trim(person.email)) is distinct from lower(trim(recipient)) then
        raise exception 'invalid_access' using errcode='23514';
      end if;
      select u.id into account from auth.users u where lower(u.email)=lower(trim(recipient))
        and private.portal_identity(u.id,lower(trim(recipient)));
      if account is null then
        raise exception 'recipient_unavailable' using errcode='23514';
      end if;
    end if;
    update private.portal_access set revoked_at=now(),revoked_by=auth.uid() where id=previous.id;
    if operation='revoke' then return null; end if;
    insert into private.portal_access(organization_id,client_id,viewer,email,sections,granted_by,expires_at)
      values(team,customer,account,lower(trim(recipient)),features,auth.uid(),now()+make_interval(days=>days))
      returning * into previous;
  elsif operation is distinct from 'status' then
    raise exception 'invalid_operation' using errcode='23514';
  end if;
  if previous.id is null then return null; end if;
  return jsonb_build_object('id',previous.id,'expires_at',previous.expires_at,'sections',previous.sections,
    'active',previous.expires_at>now() and private.portal_identity(previous.viewer,previous.email));
end $$;

create or replace function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
    'orders',case when 'orders'=any(a.sections) and 'orders'=any(ip.modules) and 'orders'=any(ip.included) then array(
      select jsonb_build_object('id',j.id,'title',j.title,'status',j.approval,'date',j.starts_at::date,
        'time',to_char(j.starts_at,'HH24:MI'),'minutes',j.minutes,'revision',j.revision)
      from public.service_jobs j where j.organization_id=a.organization_id and j.client_id=c.id
        and j.kind='orders' and j.status<>'cancelled' and j.approval<>'none'
      order by (j.approval='pending') desc,j.starts_at desc,j.id limit 30) end,
    'projects',case when 'projects'=any(a.sections) and not ('projects'=any(ip.paused_modules)) then array(
      select jsonb_build_object('title',p.name,'status',p.status,'progress',p.progress,'date',p.due_date)
      from public.projects p where p.organization_id=a.organization_id and p.client_id=c.id
      order by p.updated_at desc,p.id limit 30) end,
    'quotes',case when 'quotes'=any(a.sections) and not ('quotes'=any(ip.paused_modules)) then array(
      select jsonb_build_object('title',q.document_code,'status',q.status,'amount',q.amount,'currency',q.currency,'date',q.valid_until)
      from public.proposals q where q.organization_id=a.organization_id and q.converted_client_id=c.id
      and q.status in ('enviada','aceptada','rechazada','vencida')
      order by q.updated_at desc,q.id limit 30) end,
    'billing',case when 'billing'=any(a.sections) and not ('billing'=any(ip.paused_modules)) then array(
      select jsonb_build_object('title',b.internal_number,'status',b.status,'amount',b.total,'currency',b.currency,'date',b.issue_date)
      from public.invoices b where b.organization_id=a.organization_id and b.client_id=c.id
      and b.status in ('issued','partially_paid','paid','overdue') and not b.is_fiscal
      order by b.issue_date desc nulls last,b.id limit 30) end,
    'support',case when 'support'=any(a.sections) and not ('support'=any(ip.paused_modules)) then array(
      select jsonb_build_object('title',t.subject,'status',t.status,'date',t.target_on)
      from public.support_tickets t where t.organization_id=a.organization_id and t.client_id=c.id
      order by t.created_at desc,t.id limit 30) end
    ) order by o.name,c.business_name,a.id),'[]'::jsonb)
    from private.portal_access a join public.organizations o on o.id=a.organization_id and o.status='active'
    join public.industry_profiles ip on ip.organization_id=a.organization_id
    join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
      and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>now()
      and private.portal_identity(a.viewer,a.email));
end $$;

create function private.review_order(job uuid,expected integer,accept boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.portal_auth_ready() or accept is null then
    raise exception 'not_allowed' using errcode='42501'; end if;
  perform 1 from private.portal_access a join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
    join public.organizations o on o.id=c.organization_id and o.status='active'
    join public.industry_profiles ip on ip.organization_id=o.id
    join public.service_jobs j on j.client_id=c.id and j.organization_id=o.id
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>clock_timestamp()
      and private.portal_identity(a.viewer,a.email) and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
      and 'orders'=any(a.sections) and 'orders'=any(ip.modules) and 'orders'=any(ip.included)
      and j.id=job and j.kind='orders' and j.approval='pending' and j.status='new' and j.revision=expected
    for share of a,c,o,ip;
  if not found then raise exception 'not_allowed' using errcode='42501'; end if;
  update public.service_jobs set approval=case when accept then 'approved' else 'declined' end,
    decided_at=clock_timestamp(),decided_by=auth.uid()
    where id=job and kind='orders' and status='new' and approval='pending' and revision=expected;
  if not found then raise exception 'job_changed' using errcode='40001'; end if;
end $$;
create function public.review_order(job uuid,expected integer,accept boolean)
returns void language sql security invoker set search_path='' as $$select private.review_order(job,expected,accept)$$;
revoke all on function private.review_order(uuid,integer,boolean),public.review_order(uuid,integer,boolean) from public,anon;
grant execute on function private.review_order(uuid,integer,boolean),public.review_order(uuid,integer,boolean) to authenticated;

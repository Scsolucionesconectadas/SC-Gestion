-- Existing workspaces retain their current capabilities. SC controls exceptions to the plan.
alter table public.industry_profiles
  add column paused_modules text[] not null default '{}',
  add column excluded_modules text[] not null default '{}',
  add column contact_city text not null default '' check(length(contact_city)<=100),
  add column meeting_minutes integer not null default 30 check(meeting_minutes between 10 and 480),
  add column task_priority text not null default 'media' check(task_priority in ('baja','media','alta')),
  add column project_priority text not null default 'medium' check(project_priority in ('low','medium','high','urgent')),
  add column document_category text not null default 'general'
    check(document_category in ('general','contract','proposal','invoice','receipt','technical','legal')),
  add column payment_days integer check(payment_days between 0 and 365),
  add column ticket_priority text not null default 'normal' check(ticket_priority in ('normal','high','urgent')),
  add column mail_signature text not null default '' check(length(mail_signature)<=160),
  add column report_limit integer not null default 10 check(report_limit between 1 and 100),
  add constraint valid_company_modules check (
    private.distinct_keys(paused_modules) and private.distinct_keys(excluded_modules)
    and paused_modules <@ array['crm','quotes','projects','tasks','support','documents','billing','communications','employees','reports','agents']
    and excluded_modules <@ paused_modules
    and (not ('crm'=any(paused_modules)) or array['quotes','reports'] <@ paused_modules)
    and (not ('tasks'=any(paused_modules)) or 'support'=any(paused_modules))
  );
grant update(paused_modules,contact_city,meeting_minutes,task_priority,project_priority,
  document_category,payment_days,ticket_priority,mail_signature,report_limit) on public.industry_profiles to authenticated;
revoke update(excluded_modules) on public.industry_profiles from public,anon,authenticated;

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
        'meeting_minutes',new.meeting_minutes));
  return new;
end $$;
create or replace trigger log_industry before update of sectors,modules,included,
  paused_modules,excluded_modules,contact_city,task_priority,project_priority,document_category,
  payment_days,ticket_priority,mail_signature,report_limit,meeting_minutes,
  agenda_minutes,orders_minutes,stock_minimum,stock_depot,sales_quantity,
  pos_register,pos_enabled,purchases_enabled,purchase_days,purchase_offers on public.industry_profiles
  for each row execute function private.log_industry();

-- The same check protects existing RLS policies and the RPCs, including for owners.
create or replace function private.has_org_permission(
  target_organization_id uuid,
  requested_permission text
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.memberships membership
    join public.organizations organization on organization.id = membership.organization_id
    join public.profiles profile on profile.id = membership.user_id
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.active = true
      and organization.status = 'active'
      and profile.active = true
      and case when split_part(requested_permission,'.',1) in ('crm','quotes','projects','tasks','support','documents','billing','communications','employees','reports','agents') then exists(
        select 1 from public.industry_profiles ip where ip.organization_id=target_organization_id
          and not (split_part(requested_permission,'.',1)=any(ip.paused_modules))
      ) else true end
      and case when split_part(requested_permission,'.',1) in ('pos','purchases') then exists(
        select 1 from public.industry_profiles ip where ip.organization_id=target_organization_id
          and case split_part(requested_permission,'.',1) when 'pos' then ip.pos_enabled else ip.purchases_enabled end
      ) else true end
      and (
        membership.role = 'owner'
        or case
          when membership.permission_overrides ? requested_permission
            then coalesce((membership.permission_overrides ->> requested_permission)::boolean, false)
          else exists (
            select 1
            from public.role_permission_defaults defaults
            where defaults.role = membership.role
              and defaults.permission_code = requested_permission
              and defaults.allowed = true
          )
        end
      )
  );
$$;

-- Support uses task permissions. Its own switch must apply to reads and writes as well.
create or replace function private.can_use_support(company uuid,writing boolean) returns boolean
language sql stable security invoker set search_path='' as $$
  select private.has_org_permission(company,'clients.view') and private.has_org_permission(company,'tasks.view')
    and (not writing or private.has_org_permission(company,'tasks.write'))
    and exists(select 1 from public.industry_profiles p where p.organization_id=company and not ('support'=any(p.paused_modules)))
$$;

alter policy agent_definitions_select on public.agent_definitions using
  (private.has_org_permission(organization_id,'agents.run') or private.has_org_permission(organization_id,'agents.manage'));
alter policy agent_versions_select on public.agent_versions using
  (private.has_org_permission(organization_id,'agents.run') or private.has_org_permission(organization_id,'agents.manage'));
alter policy email_templates_select on public.email_templates using
  (private.has_org_permission(organization_id,'communications.send'));

-- Restrict the documents bucket without changing access to profile pictures or unrelated buckets.
create policy document_module_read on storage.objects as restrictive for select to authenticated
  using (bucket_id<>'organization-documents' or private.has_org_permission(private.object_organization_id(name),'documents.view'));
create policy document_module_insert on storage.objects as restrictive for insert to authenticated
  with check (bucket_id<>'organization-documents' or private.has_org_permission(private.object_organization_id(name),'documents.write'));
create policy document_module_update on storage.objects as restrictive for update to authenticated
  using (bucket_id<>'organization-documents' or private.has_org_permission(private.object_organization_id(name),'documents.write'))
  with check (bucket_id<>'organization-documents' or private.has_org_permission(private.object_organization_id(name),'documents.write'));
create policy document_module_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id<>'organization-documents' or private.has_org_permission(private.object_organization_id(name),'documents.write'));

-- Keep the original portal grant and its expiry. A pause hides its section.
create or replace function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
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

create or replace function public.create_guided_organization(new_name text,new_slug text,new_currency text,
    activity text,features text[]) returns uuid language plpgsql security invoker set search_path='' as $$
declare org uuid;
begin
  org:=public.create_organization(new_name,new_slug,new_currency);
  update public.industry_profiles set sectors=array[activity],modules=features,
    paused_modules=case when activity in ('health','ophthalmology','practice','dentistry','physio','psychology','nutrition','beauty','cosmetics','wine','retail','food','appointments','vet','gym') then array['crm','quotes','projects','support','communications','reports','agents'] else '{}'::text[] end,
    purchases_enabled='stock'=any(features),pos_enabled='sales'=any(features)
    where organization_id=org;
  if not found then raise exception 'profile_unavailable'; end if;
  return org;
end $$;

create or replace function private.sc_accounts() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',o.id,'name',o.name,'status',o.status,'internal',o.id=operator.home,
    'plan',p.plan_code,'paused_modules',p.paused_modules,'excluded_modules',p.excluded_modules,
    'pos_enabled',p.pos_enabled,'purchases_enabled',p.purchases_enabled,'modules',p.modules,'revision',p.revision,
    'seats',s.seats,'review_on',s.review_on,'subscription_revision',s.revision,
    'users',(select count(*) from public.memberships m where m.organization_id=o.id and m.active),
    'last_event',(select jsonb_build_object('at',e.occurred_at,'action',e.action)
      from private.sc_events e where e.target_org=o.id order by e.id desc limit 1)
  ) order by (o.id=operator.home) desc,o.name),'[]'::jsonb)
  from (select private.sc_operator_home() as home) operator
  join public.organizations o on operator.home is not null
  join public.industry_profiles p on p.organization_id=o.id
  join private.sc_subscriptions s on s.organization_id=o.id
$$;

-- Only the designated platform operator can restrict an already paused capability.
-- Removing a restriction never reactivates it on the company's behalf.
create function private.sc_set_module_limits(target uuid,excluded text[],expected_revision integer) returns void
language plpgsql security definer set search_path='' as $$
declare home uuid:=private.sc_operator_home();
begin
  if home is null or target is null or home=target then
    raise exception 'operator_required' using errcode='42501';
  end if;
  update public.industry_profiles set excluded_modules=excluded
    where organization_id=target and revision=expected_revision and excluded <@ paused_modules
      and exists(select 1 from public.organizations o where o.id=target and o.status<>'archived');
  if not found then raise exception 'review_active_modules_or_revision' using errcode='23514';end if;
end $$;
create function public.sc_set_module_limits(target uuid,excluded text[],expected_revision integer) returns void
language sql security invoker set search_path='' as $$
  select private.sc_set_module_limits(target,excluded,expected_revision)
$$;
revoke all on function private.sc_set_module_limits(uuid,text[],integer), public.sc_set_module_limits(uuid,text[],integer) from public,anon;
grant execute on function private.sc_set_module_limits(uuid,text[],integer), public.sc_set_module_limits(uuid,text[],integer) to authenticated;

-- Private timelines. Only explicitly published ticket replies enter the portal.
alter table public.support_tickets add column category text not null default 'Consulta'
  check(char_length(trim(category)) between 1 and 50),
  add column channel text not null default 'other' check(channel in ('other','phone','email','web','chat','onsite'));
grant insert(category,channel) on public.support_tickets to authenticated;
alter table public.support_messages add column portal_visible boolean not null default false
  check(not portal_visible or kind='answer');

create function private.share_ticket_reply(company uuid,ticket uuid,expected_revision integer,body text)
returns integer language plpgsql security definer set search_path='' as $$
declare next_revision integer;
begin
  if expected_revision is null or nullif(trim(body),'') is null then
    raise exception 'invalid_reply' using errcode='23514';
  end if;
  -- Same assignment, tenant, access, lock and transition rules as a recorded answer.
  next_revision:=private.add_support_message(company,ticket,expected_revision,'answer',body);
  update public.support_messages set portal_visible=true
    where ticket_id=ticket and organization_id=company and revision=next_revision and kind='answer';
  if not found then raise exception 'missing_reply'; end if;
  return next_revision;
end $$;
create function public.share_ticket_reply(company uuid,ticket uuid,expected_revision integer,body text)
returns integer language sql security invoker set search_path='' as $$
  select private.share_ticket_reply(company,ticket,expected_revision,body)
$$;
revoke all on function private.share_ticket_reply(uuid,uuid,integer,text),public.share_ticket_reply(uuid,uuid,integer,text) from public,anon;
grant execute on function private.share_ticket_reply(uuid,uuid,integer,text),public.share_ticket_reply(uuid,uuid,integer,text) to authenticated;

create unique index service_jobs_pair on public.service_jobs(id,organization_id);
create table public.work_entries (
  id uuid primary key,
  organization_id uuid not null references public.organizations on delete cascade,
  job_id uuid, ticket_id uuid, project_id uuid,
  foreign key(job_id,organization_id) references public.service_jobs(id,organization_id) on delete cascade,
  foreign key(ticket_id,organization_id) references public.support_tickets(id,organization_id) on delete cascade,
  foreign key(project_id,organization_id) references public.projects(id,organization_id) on delete cascade,
  check(num_nonnulls(job_id,ticket_id,project_id)=1),
  body text not null check(char_length(trim(body)) between 1 and 3000),
  kind text not null default 'note' check(kind in ('note','report')),
  minutes integer check(minutes between 1 and 1440),
  supplies text check(char_length(supplies)<=500),
  signed_by text check(char_length(trim(signed_by)) between 2 and 100),
  check(case when kind='report' then minutes is not null and job_id is not null
    else num_nonnulls(minutes,supplies,signed_by)=0 end),
  mentions uuid[] not null default '{}' check(cardinality(mentions)<=30),
  file_name text check(char_length(trim(file_name)) between 1 and 180),
  file_type text check(file_type in ('image/png','image/jpeg','image/webp','application/pdf')),
  check((file_name is null)=(file_type is null)),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null
);
create index entry_by_project on public.work_entries(organization_id,project_id,created_at desc) where project_id is not null;
create index entry_by_ticket on public.work_entries(organization_id,ticket_id,created_at desc) where ticket_id is not null;
create index entry_by_order on public.work_entries(organization_id,job_id,created_at desc) where job_id is not null;
create index work_entry_author on public.work_entries(created_by);
alter table public.work_entries enable row level security;
revoke all on public.work_entries from public,anon,authenticated;
grant select,insert(id,organization_id,job_id,ticket_id,project_id,body,kind,minutes,supplies,signed_by,mentions,file_name,file_type)
  on public.work_entries to authenticated;

create function private.work_access(team uuid,job uuid,ticket uuid,project uuid,writing boolean)
returns boolean language sql stable security invoker set search_path='' as $$
  select case
    when job is not null then private.module_access(team,'orders',writing)
      and exists(select 1 from public.service_jobs where organization_id=team and id=job and kind='orders'
        and (not writing or status not in ('done','cancelled')))
    when ticket is not null then private.can_use_support(team,writing)
      and exists(select 1 from public.support_tickets where organization_id=team and id=ticket
        and (not writing or status<>'resolved'))
    when project is not null then private.has_org_permission(team,'projects.view')
      and (not writing or private.has_org_permission(team,'projects.write'))
      and exists(select 1 from public.projects where organization_id=team and id=project
        and (not writing or status<>'cancelled'))
    else false end
$$;
revoke all on function private.work_access(uuid,uuid,uuid,uuid,boolean) from public,anon;
grant execute on function private.work_access(uuid,uuid,uuid,uuid,boolean) to authenticated;
create policy entries_read on public.work_entries for select to authenticated
  using(private.work_access(organization_id,job_id,ticket_id,project_id,false));
create policy entries_add on public.work_entries for insert to authenticated
  with check(created_by=auth.uid() and private.work_access(organization_id,job_id,ticket_id,project_id,true));

-- A private file belongs to one record, separate from the general document library.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('work-evidence','work-evidence',false,15728640,array['image/png','image/jpeg','image/webp','application/pdf']);
create function private.work_upload(object_name text) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare path text[]:=string_to_array(object_name,'/'); target uuid;
begin
  if cardinality(path)<>4 or path[2] not in ('orders','support','projects') then return false; end if;
  target:=path[3]::uuid;
  return path[4]::uuid::text=path[4] and private.work_access(path[1]::uuid,
    case when path[2]='orders' then target end,case when path[2]='support' then target end,
    case when path[2]='projects' then target end,true);
exception when invalid_text_representation then return false;
end $$;
revoke all on function private.work_upload(text) from public,anon;
grant execute on function private.work_upload(text) to authenticated;
create policy work_proof_create on storage.objects for insert to authenticated
  with check(bucket_id='work-evidence' and private.work_upload(name));
create policy work_proof_read on storage.objects for select to authenticated
  using(bucket_id='work-evidence' and exists(
    select 1 from public.work_entries w where w.id::text=split_part(name,'/',4) and w.file_name is not null
      and name=w.organization_id::text||'/'||case when w.job_id is not null then 'orders' when w.ticket_id is not null then 'support' else 'projects' end
      ||'/'||coalesce(w.job_id,w.ticket_id,w.project_id)::text||'/'||w.id::text));

-- Reject stale reports, forged files and notifications addressed outside the record's scope.
create function private.check_work_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare area text:=case when new.job_id is not null then 'orders' when new.ticket_id is not null then 'support' else 'projects' end;
  required text[]; record_id uuid:=coalesce(new.job_id,new.ticket_id,new.project_id);
begin
  if not private.work_access(new.organization_id,new.job_id,new.ticket_id,new.project_id,true) then
    raise exception 'record_unavailable' using errcode='42501';
  end if;
  if new.kind='report' and not exists(select 1 from public.service_jobs j where j.id=new.job_id
    and j.organization_id=new.organization_id and j.status in ('started','ready') and j.approval in ('none','approved') for update)
    then raise exception 'start_order_first' using errcode='23514'; end if;
  if new.file_name is not null and not exists(select 1 from storage.objects o where o.bucket_id='work-evidence'
    and o.name=new.organization_id::text||'/'||area||'/'||record_id::text||'/'||new.id::text
    and o.owner_id=auth.uid()::text and o.metadata->>'mimetype'=new.file_type
    and (o.metadata->>'size')::bigint between 1 and 15728640)
    then raise exception 'missing_file' using errcode='23514'; end if;
  required:=case area when 'support' then array['tasks.view','clients.view']
    when 'orders' then array['orders.view','clients.view'] else array['projects.view'] end;
  if exists(select 1 from unnest(new.mentions) recipient(id) where not exists(
    select 1 from public.memberships m join public.profiles p on p.id=m.user_id and p.active
    where m.active and m.organization_id=new.organization_id and m.user_id=recipient.id and
    (m.role='owner' or not exists(select 1 from unnest(required) r(code)
      where not coalesce((m.permission_overrides->>r.code)::boolean,
        exists(select from public.role_permission_defaults d where d.role=m.role and d.permission_code=r.code and d.allowed))))
  )) then raise exception 'invalid_recipient' using errcode='22023'; end if;
  return new;
end $$;
revoke all on function private.check_work_entry() from public,anon,authenticated;
create trigger check_entry before insert on public.work_entries for each row execute function private.check_work_entry();

create function private.notify_work_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare area text:=case when new.job_id is not null then 'operations' when new.ticket_id is not null then 'support' else 'projects' end;
begin
  insert into public.notifications(organization_id,user_id,title,body,kind,entity_type,entity_id,action_url,dedupe_key)
    select new.organization_id,id,'Te mencionaron en una nota interna',
      case area when 'operations' then 'Revisá la orden de trabajo.' when 'support' then 'Revisá el ticket.' else 'Revisá el proyecto.' end,
      'info',area,coalesce(new.job_id,new.ticket_id,new.project_id),'#'||area,'work-entry:'||new.id::text||':'||id::text
    from (select distinct unnest(new.mentions) id) recipients where id<>new.created_by
    on conflict(dedupe_key) do nothing;
  return new;
end $$;
revoke all on function private.notify_work_entry() from public,anon,authenticated;
create trigger notify_entry after insert on public.work_entries for each row execute function private.notify_work_entry();

create function private.require_delivery_report() returns trigger language plpgsql security definer set search_path='' as $$
declare rule text;
begin
  if old.kind='orders' and new.status='done' then
    select settings#>>'{work,delivery}' into rule from public.organizations where id=new.organization_id;
    if rule in ('report','evidence','acceptance') and not exists(
      select 1 from public.work_entries w where w.organization_id=new.organization_id and w.job_id=new.id
      and w.kind='report' and (rule='report' or (w.file_name is not null and (rule='evidence' or w.signed_by is not null))))
      then raise exception 'report_required' using errcode='23514'; end if;
  end if;
  return new;
end $$;
revoke all on function private.require_delivery_report() from public,anon,authenticated;
create trigger require_delivery_report before update of status on public.service_jobs
  for each row execute function private.require_delivery_report();

create or replace function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'access_id',a.id,'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
    'orders',case when 'orders'=any(a.sections) and 'orders'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('id',j.id,'title',j.title,'status',j.approval,'date',j.starts_at::date,
        'time',to_char(j.starts_at,'HH24:MI'),'minutes',j.minutes,'revision',j.revision)
      from public.service_jobs j where j.organization_id=a.organization_id and j.client_id=c.id
        and j.kind='orders' and j.status<>'cancelled' and j.approval<>'none'
      order by (j.approval='pending') desc,j.starts_at desc,j.id limit 30) end,
    'projects',case when 'projects'=any(a.sections) and 'projects'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',p.name,'status',p.status,'progress',p.progress,'date',p.due_date)
      from public.projects p where p.organization_id=a.organization_id and p.client_id=c.id
      order by p.updated_at desc,p.id limit 30) end,
    'quotes',case when 'quotes'=any(a.sections) and 'quotes'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',q.document_code,'status',q.status,'amount',q.amount,'currency',q.currency,'date',q.valid_until)
      from public.proposals q where q.organization_id=a.organization_id and q.converted_client_id=c.id
      and q.status in ('enviada','aceptada','rechazada','vencida')
      order by q.updated_at desc,q.id limit 30) end,
    'billing',case when 'billing'=any(a.sections) and 'billing'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',b.internal_number,'status',b.status,'amount',b.total,'currency',b.currency,'date',b.issue_date,
        'balance',case when b.document_type not in ('invoice','debit_note') then null
          when b.status='paid' then 0 else greatest(0,b.total-coalesce((select sum(pay.amount) from public.payments pay
          where pay.invoice_id=b.id and pay.organization_id=b.organization_id and pay.currency=b.currency),0)) end)
      from public.invoices b where b.organization_id=a.organization_id and b.client_id=c.id
      and b.status in ('issued','partially_paid','paid','overdue') and not b.is_fiscal
      order by b.issue_date desc nulls last,b.id limit 30) end,
    'support',case when 'support'=any(a.sections) and 'support'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',t.subject,'status',t.status,'date',t.target_on,
        'replies',array(select jsonb_build_object('body',m.message,'sent_at',m.created_at)
          from public.support_messages m where m.organization_id=t.organization_id and m.ticket_id=t.id
          and m.kind='answer' and m.portal_visible order by m.revision desc limit 20))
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

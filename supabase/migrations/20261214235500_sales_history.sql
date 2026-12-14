-- Keep the original owner of a note even when a sale is converted or a client is merged.
alter table public.work_entries
  add column prospect_id uuid,
  add column client_id uuid,
  add column proposal_id uuid,
  add foreign key (prospect_id,organization_id) references public.prospects(id,organization_id) on delete cascade,
  add foreign key (client_id,organization_id) references public.clients(id,organization_id) on delete cascade,
  add foreign key (proposal_id,organization_id) references public.proposals(id,organization_id) on delete cascade,
  drop constraint work_entries_check,
  add constraint work_one_target check(num_nonnulls(job_id,ticket_id,project_id,prospect_id,client_id,proposal_id)=1);
grant insert(prospect_id,client_id,proposal_id) on public.work_entries to authenticated;
create index entry_by_client on public.work_entries(organization_id,client_id,created_at desc) where client_id is not null;
create index entry_by_proposal on public.work_entries(organization_id,proposal_id,created_at desc) where proposal_id is not null;
create index entry_by_prospect on public.work_entries(organization_id,prospect_id,created_at desc) where prospect_id is not null;

create function private.sales_access(team uuid,area text,record_id uuid,writing boolean)
returns boolean language sql stable security invoker set search_path='' as $$
  select case area
    when 'prospects' then private.has_org_permission(team,'crm.view')
      and (not writing or private.has_org_permission(team,'crm.write'))
      and exists(select from public.prospects where id=record_id and organization_id=team)
    when 'clients' then private.has_org_permission(team,'clients.view')
      and (not writing or private.has_org_permission(team,'clients.write'))
      and exists(select from public.clients where id=record_id and organization_id=team
        and (not writing or merged_into_id is null))
    when 'proposals' then private.has_org_permission(team,'quotes.view')
      and (not writing or private.has_org_permission(team,'quotes.write'))
      and exists(select from public.proposals where id=record_id and organization_id=team)
    else false end
$$;
revoke all on function private.sales_access(uuid,text,uuid,boolean) from public,anon;
grant execute on function private.sales_access(uuid,text,uuid,boolean) to authenticated;

create policy sales_entry_read on public.work_entries for select to authenticated
  using(case
    when prospect_id is not null then private.sales_access(organization_id,'prospects',prospect_id,false)
    when client_id is not null then private.sales_access(organization_id,'clients',client_id,false)
    when proposal_id is not null then private.sales_access(organization_id,'proposals',proposal_id,false)
    else false end);
create policy sales_entry_add on public.work_entries for insert to authenticated
  with check(created_by=auth.uid() and case
    when prospect_id is not null then private.sales_access(organization_id,'prospects',prospect_id,true)
    when client_id is not null then private.sales_access(organization_id,'clients',client_id,true)
    when proposal_id is not null then private.sales_access(organization_id,'proposals',proposal_id,true)
    else false end);

create or replace function private.work_upload(object_name text) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare path text[]:=string_to_array(object_name,'/'); target uuid;
begin
  if cardinality(path)=4 and path[2] in ('clients','prospects','proposals') then
    return path[4]::uuid::text=path[4] and private.sales_access(path[1]::uuid,path[2],path[3]::uuid,true);
  end if;
  if cardinality(path)<>4 or path[2] not in ('orders','support','projects') then return false; end if;
  target:=path[3]::uuid;
  return path[4]::uuid::text=path[4] and private.work_access(path[1]::uuid,
    case when path[2]='orders' then target end,case when path[2]='support' then target end,
    case when path[2]='projects' then target end,true);
exception when invalid_text_representation then return false;
end $$;
create policy sales_proof_read on storage.objects for select to authenticated
  using(bucket_id='work-evidence' and exists(
    select from public.work_entries w where w.file_name is not null
      and name=w.organization_id::text||'/'||case when w.prospect_id is not null then 'prospects'
        when w.proposal_id is not null then 'proposals' else 'clients' end
      ||'/'||coalesce(w.prospect_id,w.proposal_id,w.client_id)::text||'/'||w.id::text));

create or replace function private.check_work_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare area text:=case when new.job_id is not null then 'orders' when new.ticket_id is not null then 'support' when new.prospect_id is not null then 'prospects'
  when new.client_id is not null then 'clients' when new.proposal_id is not null then 'proposals' else 'projects' end;
  required text[]; record_id uuid:=coalesce(new.job_id,new.ticket_id,new.project_id,new.prospect_id,new.client_id,new.proposal_id);
begin
  if not (case when area in ('clients','prospects','proposals')
      then private.sales_access(new.organization_id,area,record_id,true)
      else private.work_access(new.organization_id,new.job_id,new.ticket_id,new.project_id,true) end) then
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
    when 'prospects' then array['crm.view'] when 'clients' then array['clients.view']
    when 'proposals' then array['quotes.view'] when 'orders' then array['orders.view','clients.view'] else array['projects.view'] end;
  if exists(select 1 from unnest(new.mentions) recipient(id) where not exists(
    select 1 from public.memberships m join public.profiles p on p.id=m.user_id and p.active
    where m.active and m.organization_id=new.organization_id and m.user_id=recipient.id and
    (m.role='owner' or not exists(select 1 from unnest(required) r(code)
      where not coalesce((m.permission_overrides->>r.code)::boolean,
        exists(select from public.role_permission_defaults d where d.role=m.role and d.permission_code=r.code and d.allowed))))
  )) then raise exception 'invalid_recipient' using errcode='22023'; end if;
  return new;
end $$;

create or replace function private.notify_work_entry() returns trigger language plpgsql security definer set search_path='' as $$
declare area text:=case when new.job_id is not null then 'operations' when new.ticket_id is not null then 'support' when new.prospect_id is not null then 'prospects'
  when new.client_id is not null then 'clients' when new.proposal_id is not null then 'proposals' else 'projects' end;
begin
  insert into public.notifications(organization_id,user_id,title,body,kind,entity_type,entity_id,action_url,dedupe_key)
    select new.organization_id,id,'Te mencionaron en una nota interna',
      case area when 'operations' then 'Revisá la orden de trabajo.' when 'support' then 'Revisá el ticket.' when 'prospects' then 'Revisá la oportunidad.' when 'clients' then 'Revisá la ficha del cliente.'
        when 'proposals' then 'Revisá la versión del presupuesto.' else 'Revisá el proyecto.' end,
      'info',area,coalesce(new.job_id,new.ticket_id,new.project_id,new.prospect_id,new.client_id,new.proposal_id),'#'||area,'work-entry:'||new.id::text||':'||id::text
    from (select distinct unnest(new.mentions) id) recipients where id<>new.created_by
    on conflict(dedupe_key) do nothing;
  return new;
end $$;

-- Reviewed outgoing PDFs live apart from internal evidence and billing.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('sales-mail','sales-mail',false,10485760,array['application/pdf']);

create function private.sales_mail_access(object_name text,writing boolean) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare path text[]:=string_to_array(object_name,'/'); team uuid; quote uuid;
begin
  if cardinality(path)<>6 or path[6] !~ '^[A-Za-z0-9_-]{1,100}[.]pdf$' then return false; end if;
  team:=path[1]::uuid;
  quote:=path[2]::uuid;
  if not (private.has_org_permission(team,'communications.send') and private.has_org_permission(team,'crm.view')
      and private.sales_access(team,'proposals',quote,false)) then return false; end if;
  if writing then
    return path[4]=auth.uid()::text and path[5]::uuid::text=path[5]
      and exists(select from public.proposals q where q.id=quote and q.organization_id=team
        and q.version::text=path[3] and q.status in ('aprobada','enviada','aceptada'));
  end if;
  return exists(select from public.email_messages m where m.id=path[5]::uuid and m.organization_id=team
    and m.related_type='proposal' and m.related_id=quote and object_name=any(m.attachment_paths));
exception when invalid_text_representation then return false;
end $$;
revoke all on function private.sales_mail_access(text,boolean) from public,anon;
grant execute on function private.sales_mail_access(text,boolean) to authenticated;
create policy sales_mail_add on storage.objects for insert to authenticated
  with check(bucket_id='sales-mail' and private.sales_mail_access(name,true));
create policy sales_mail_read on storage.objects for select to authenticated
  using(bucket_id='sales-mail' and private.sales_mail_access(name,false));

alter table public.email_messages add column quote_version integer, add column quote_updated_at timestamptz;
create function private.validate_sales_mail() returns trigger language plpgsql security definer set search_path='' as $$
declare proposal public.proposals; path text; prefix text; bytes bigint:=0; weight bigint;
begin
  if tg_op='UPDATE' and old.quote_version is not null then
    if (new.organization_id,new.id,new.created_by,new.related_type,new.related_id,new.quote_version,new.quote_updated_at,
        new.attachment_paths,new.to_addresses,new.cc_addresses,new.subject,new.html_body,new.text_body)
      is distinct from (old.organization_id,old.id,old.created_by,old.related_type,old.related_id,old.quote_version,
        old.quote_updated_at,old.attachment_paths,old.to_addresses,old.cc_addresses,old.subject,old.html_body,old.text_body)
      then raise exception 'sales_mail_locked' using errcode='23514'; end if;
    return new;
  end if;
  if new.related_type is distinct from 'proposal' then
    new.quote_version:=null; new.quote_updated_at:=null; return new;
  end if;
  if tg_op='UPDATE' and old.related_type='proposal' and cardinality(new.attachment_paths)=0 then
    new.quote_version:=null; new.quote_updated_at:=null; return new;
  end if;
  if new.created_by is distinct from auth.uid() or not private.has_org_permission(new.organization_id,'communications.send')
    or not private.has_org_permission(new.organization_id,'crm.view')
    or not private.sales_access(new.organization_id,'proposals',new.related_id,false)
    then raise exception 'proposal_unavailable' using errcode='42501'; end if;
  select * into strict proposal from public.proposals where id=new.related_id and organization_id=new.organization_id for share;
  if cardinality(new.attachment_paths)>0 then
    if proposal.status not in ('aprobada','enviada','aceptada') or new.quote_version is distinct from proposal.version
      or new.quote_updated_at is distinct from proposal.updated_at or cardinality(new.attachment_paths)>3
      or (cardinality(new.attachment_paths)>1 and exists(select from public.organizations where id=new.organization_id
         and settings#>>'{quotes,allow_annexes}'='false'))
      then raise exception 'invalid_proposal_package' using errcode='23514'; end if;
    prefix:=new.organization_id::text||'/'||proposal.id::text||'/'||proposal.version::text||'/'||
      new.created_by::text||'/'||new.id::text||'/';
    foreach path in array new.attachment_paths loop
      select (o.metadata->>'size')::bigint into weight from storage.objects o where o.name=path and o.bucket_id='sales-mail'
        and o.owner_id=auth.uid()::text and o.metadata->>'mimetype'='application/pdf';
      if weight is null or weight<1 or not starts_with(path,prefix) or not private.sales_mail_access(path,true)
        then raise exception 'invalid_sales_attachment' using errcode='23514'; end if;
      bytes:=bytes+weight;
    end loop;
    if bytes>10485760 then raise exception 'sales_package_too_large' using errcode='23514'; end if;
  end if;
  new.quote_version:=proposal.version;
  new.quote_updated_at:=proposal.updated_at;
  return new;
end $$;
revoke all on function private.validate_sales_mail() from public,anon,authenticated;
create trigger validate_sales_mail before insert or update on public.email_messages
  for each row execute function private.validate_sales_mail();

-- Keep all existing saved filters and allow a bounded display mode.
create or replace function public.save_pipeline_view(
  p_organization_id uuid,
  p_name text,
  p_filters jsonb,
  p_is_default boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_view public.pipeline_saved_views%rowtype;
  normalized_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  allowed_keys text[] := array[
    'search', 'owner', 'sector', 'followup', 'probability', 'currency',
    'outcome', 'limit', 'hide_empty', 'layout', 'sales'
  ];
begin
  if (select auth.uid()) is null then
    raise exception 'Necesitas iniciar sesion para guardar una vista.' using errcode = '42501';
  end if;
  if not private.has_org_permission(p_organization_id, 'crm.view') then
    raise exception 'No tenes acceso al pipeline de esta empresa.' using errcode = '42501';
  end if;
  if char_length(normalized_name) not between 2 and 60 then
    raise exception 'El nombre de la vista debe tener entre 2 y 60 caracteres.' using errcode = '22023';
  end if;
  if p_filters is null or jsonb_typeof(p_filters) <> 'object' then
    raise exception 'Los filtros de la vista no son validos.' using errcode = '22023';
  end if;
  if p_filters ? 'sales' and coalesce(p_filters->>'sales','') not in ('all','none','due','expired','convert') then
    raise exception 'Filtro de presupuestos desconocido.' using errcode = '22023';
  end if;
  if p_filters ? 'layout' and coalesce(p_filters->>'layout','') not in ('board','list','forecast') then
    raise exception 'Formato de vista desconocido.' using errcode = '22023';
  end if;
  if p_filters - allowed_keys <> '{}'::jsonb or octet_length(p_filters::text) > 10000 then
    raise exception 'La vista contiene filtros no permitidos.' using errcode = '22023';
  end if;

  if p_is_default then
    update public.pipeline_saved_views
    set is_default = false
    where organization_id = p_organization_id
      and user_id = (select auth.uid())
      and is_default;
  end if;

  insert into public.pipeline_saved_views(
    organization_id, user_id, name, filters, is_default
  ) values (
    p_organization_id, (select auth.uid()), normalized_name, p_filters, coalesce(p_is_default, false)
  )
  on conflict (organization_id, user_id, name)
  do update set
    filters = excluded.filters,
    is_default = excluded.is_default,
    updated_at = now()
  returning * into saved_view;

  return jsonb_build_object(
    'id', saved_view.id,
    'name', saved_view.name,
    'is_default', saved_view.is_default
  );
end;
$$;

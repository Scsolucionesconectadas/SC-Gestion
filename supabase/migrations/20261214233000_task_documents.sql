-- A document stays in the organization's library. Links never expand its visibility.
create unique index documents_id_organization_key on public.documents(id,organization_id);
create table public.task_documents (
  organization_id uuid not null,
  task_id uuid not null,
  document_id uuid not null,
  linked_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (organization_id,task_id,document_id),
  foreign key(task_id,organization_id) references public.tasks(id,organization_id) on delete cascade,
  foreign key(document_id,organization_id) references public.documents(id,organization_id) on delete cascade
);
create index task_documents_file_idx on public.task_documents(document_id,organization_id);
create index task_documents_author_idx on public.task_documents(linked_by);
alter table public.task_documents enable row level security;
revoke all on public.task_documents from public, anon, authenticated;
grant select,delete,insert(organization_id,task_id,document_id) on public.task_documents to authenticated;

create policy task_files_read on public.task_documents for select to authenticated using (
  private.has_org_permission(organization_id,'tasks.view')
  and private.has_org_permission(organization_id,'documents.view')
);
create policy task_files_link on public.task_documents for insert to authenticated with check (
  private.has_org_permission(organization_id,'tasks.write')
  and private.has_org_permission(organization_id,'tasks.view')
  and private.has_org_permission(organization_id,'documents.write')
  and private.has_org_permission(organization_id,'documents.view')
  and exists(select 1 from public.documents d where d.id=task_documents.document_id
    and d.organization_id=task_documents.organization_id and d.status<>'archived')
);
create policy task_files_unlink on public.task_documents for delete to authenticated using (
  private.has_org_permission(organization_id,'tasks.write')
  and private.has_org_permission(organization_id,'tasks.view')
  and private.has_org_permission(organization_id,'documents.write')
  and private.has_org_permission(organization_id,'documents.view')
);

-- The storage upload happens first. The metadata and the relation commit together.
create function public.attach_task_file(p_org uuid,p_task uuid,p_file uuid,p_title text,p_mime text,p_bytes bigint)
returns uuid language plpgsql security invoker set search_path=pg_catalog as $$
declare path text:=p_org::text||'/task-'||p_file::text;
begin
  if p_file is null or coalesce(length(trim(p_title)),0) not between 1 and 180
     or coalesce(p_mime,'') not in ('application/pdf','image/png','image/jpeg','image/webp')
     or coalesce(p_bytes,0) not between 1 and 15728640 then
    raise exception 'Invalid document' using errcode='22023';
  end if;
  insert into public.documents(id,organization_id,title,category,status,storage_path,mime_type,size_bytes,created_by)
    values(p_file,p_org,trim(p_title),'general','draft',path,p_mime,p_bytes,auth.uid());
  insert into public.task_documents(organization_id,task_id,document_id) values(p_org,p_task,p_file);
  return p_file;
end;
$$;
revoke all on function public.attach_task_file(uuid,uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.attach_task_file(uuid,uuid,uuid,text,text,bigint) to authenticated;

-- Only currently authorized team members can receive a notification or be mentioned.
create function private.task_recipient(company uuid,person uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
  select exists (
    select 1 from public.memberships m
    join public.organizations o on o.id=m.organization_id and o.status='active'
    join public.profiles p on p.id=m.user_id and p.active
    join public.industry_profiles ip on ip.organization_id=o.id and not ('tasks'=any(ip.paused_modules))
    where m.organization_id=company and m.user_id=person and m.active and (
      m.role='owner' or case when m.permission_overrides ? 'tasks.view'
        then coalesce((m.permission_overrides->>'tasks.view')::boolean,false)
        else exists(select 1 from public.role_permission_defaults d where d.role=m.role
          and d.permission_code='tasks.view' and d.allowed) end)
  )
$$;
revoke all on function private.task_recipient(uuid,uuid) from public,anon,authenticated;

create function private.check_task_mentions() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if cardinality(new.mentions)>30 or exists (
    select from unnest(new.mentions) as mentioned(id)
    where not private.task_recipient(new.organization_id,mentioned.id)
  ) then raise exception 'Invalid task recipient' using errcode='22023'; end if;
  return new;
end;
$$;
revoke all on function private.check_task_mentions() from public,anon,authenticated;
create trigger task_mentions_validate before insert or update of organization_id,mentions on public.task_comments
  for each row execute function private.check_task_mentions();

create or replace function public.notify_task_comment() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  insert into public.notifications(organization_id,user_id,title,body,kind,entity_type,entity_id,action_url,dedupe_key)
  select new.organization_id,r.person,
    case when r.person=any(new.mentions) then 'Te mencionaron en una tarea' else 'Nuevo comentario en una tarea' end,
    'Abrí la tarea para consultar la actualización.', 'info','task',new.task_id,'#tasks',
    'task-comment:'||new.id::text||':'||r.person::text
  from (
    select assigned_to from public.tasks where id=new.task_id and organization_id=new.organization_id
    union select user_id from public.task_watchers where task_id=new.task_id and organization_id=new.organization_id
    union select unnest(new.mentions)
  ) as r(person)
  where r.person<>new.author_id and private.task_recipient(new.organization_id,r.person)
  on conflict(dedupe_key) do nothing;
  return new;
end;
$$;

begin;
-- Assignment notifications use ON CONFLICT (dedupe_key). NULL keys remain distinct.
drop index public.notifications_dedupe_key_idx;
create unique index notifications_dedupe_key_idx on public.notifications(dedupe_key);
create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  title text not null check (length(trim(title)) between 2 and 160),
  responsible_id uuid references public.profiles(id) on delete set null,
  due_date date,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  source_proposal_id uuid,
  source_version integer,
  source_position integer,
  sold_hours numeric not null default 0 check (sold_hours >= 0),
  created_at timestamptz not null default now(),
  unique (id, project_id, organization_id),
  unique (project_id, source_proposal_id, source_version, source_position),
  foreign key (project_id, organization_id) references public.projects(id, organization_id) on delete cascade
);
create index project_milestones_lookup on public.project_milestones(organization_id, project_id);
alter table public.tasks add unique (id, project_id, organization_id);
create table public.project_time_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  milestone_id uuid not null,
  task_id uuid,
  user_id uuid not null default auth.uid() references public.profiles(id),
  work_date date not null,
  hours numeric(4,2) not null check (hours > 0 and hours <= 24),
  note text not null default '' check (length(note) <= 500),
  foreign key (milestone_id, project_id, organization_id)
    references public.project_milestones(id, project_id, organization_id) on delete cascade,
  foreign key (task_id, project_id, organization_id)
    references public.tasks(id, project_id, organization_id) on delete set null (task_id)
);
create index project_time_entries_lookup on public.project_time_entries(organization_id, project_id, work_date, id);
alter table public.project_milestones enable row level security;
alter table public.project_time_entries enable row level security;
revoke all on public.project_milestones, public.project_time_entries from public, anon, authenticated;
grant select on public.project_milestones, public.project_time_entries to authenticated;
grant insert (id, organization_id, project_id, title, responsible_id, due_date),
      update (responsible_id, due_date, accepted_at) on public.project_milestones to authenticated;
grant insert (id, organization_id, project_id, milestone_id, task_id, work_date, hours, note)
  on public.project_time_entries to authenticated;
create policy milestones_read on public.project_milestones for select to authenticated
using (private.has_org_permission(organization_id, 'projects.view'));
create policy milestones_add on public.project_milestones for insert to authenticated
with check (private.has_org_permission(organization_id, 'projects.view') and private.has_org_permission(organization_id, 'projects.write'));
create policy milestones_edit on public.project_milestones for update to authenticated
using (accepted_at is null and private.has_org_permission(organization_id, 'projects.write'))
with check (private.has_org_permission(organization_id, 'projects.view') and private.has_org_permission(organization_id, 'projects.write'));
create policy time_read on public.project_time_entries for select to authenticated
using (private.has_org_permission(organization_id, 'projects.view'));
create policy time_add on public.project_time_entries for insert to authenticated
with check (user_id = (select auth.uid()) and private.has_org_permission(organization_id, 'projects.view')
  and (private.has_org_permission(organization_id, 'projects.write') or private.has_org_permission(organization_id, 'tasks.write'))
  and (task_id is null or private.has_org_permission(organization_id, 'tasks.view')));

create function private.check_project_milestone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.responsible_id is not null and (tg_op = 'INSERT' or new.responsible_id is distinct from old.responsible_id)
     and not exists (select 1 from public.memberships m where m.organization_id = new.organization_id
                     and m.user_id = new.responsible_id and m.active) then
    raise exception 'El responsable debe pertenecer a la empresa activa.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.accepted_at is not null and old.accepted_at is null then
    new.accepted_at := now();
    new.accepted_by := auth.uid();
  end if;
  return new;
end $$;
revoke all on function private.check_project_milestone() from public, anon, authenticated;
create trigger check_project_milestone before insert or update on public.project_milestones
for each row execute function private.check_project_milestone();

-- Preserve the accepted version. Legacy proposals can lack a snapshot.
create function private.copy_project_stages(q public.proposals) returns void
language sql security definer set search_path = '' as $$
  with version_data as (
    select v.snapshot->'sections' as sections from public.proposal_versions v
    where v.organization_id=q.organization_id and v.proposal_id=q.id and v.version=q.version
      and jsonb_typeof(v.snapshot->'sections')='array'
  ), stages as (
    select stage->>'title' as title, pos as position,
      (select coalesce(sum((line->>'quantity')::numeric),0) from jsonb_array_elements(stage->'items') line
       where lower(trim(line->>'unit'))='hora') as hours
    from version_data, jsonb_array_elements(sections) with ordinality v(stage,pos)
    union all
    select s.title, row_number() over (order by s.position,s.id),
      coalesce(sum(i.quantity) filter (where lower(trim(i.unit))='hora'),0)
    from public.proposal_sections s left join public.proposal_items i
      on i.section_id=s.id and i.proposal_id=s.proposal_id and i.organization_id=s.organization_id
    where s.proposal_id=q.id and s.organization_id=q.organization_id and not exists(select 1 from version_data)
    group by s.id,s.title,s.position
  )
  insert into public.project_milestones(organization_id,project_id,title,source_proposal_id,source_version,source_position,sold_hours)
    select q.organization_id,q.converted_project_id,title,q.id,q.version,position,hours from stages
    where q.status='aceptada' and q.converted_project_id is not null
    on conflict (project_id,source_proposal_id,source_version,source_position) do nothing
$$;
revoke all on function private.copy_project_stages(public.proposals) from public, anon, authenticated;
create function private.seed_converted_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_org_permission(new.organization_id, 'projects.write') then
    raise exception 'Sin permiso para vincular el proyecto.' using errcode='42501';
  end if;
  perform private.copy_project_stages(new);
  return new;
end $$;
revoke all on function private.seed_converted_project() from public, anon, authenticated;
create trigger seed_converted_project after update of converted_project_id on public.proposals
for each row when (new.converted_project_id is not null and new.converted_project_id is distinct from old.converted_project_id)
execute function private.seed_converted_project();
select private.copy_project_stages(p) from public.proposals p
where p.status='aceptada' and p.converted_project_id is not null;

-- The quote builder revoked direct UPDATE on proposals, including SELECT FOR UPDATE.
-- Keep the conversion transaction and its idempotency lock behind one checked entry point.
alter function public.convert_accepted_proposal(uuid,jsonb) set schema private;
revoke all on function private.convert_accepted_proposal(uuid,jsonb) from public, anon, authenticated;
create function public.convert_accepted_proposal(p_proposal_id uuid,p_conversion jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  assigned uuid;
  existing_project uuid;
  create_project boolean := coalesce((p_conversion->>'create_project')::boolean,false);
begin
  select q.organization_id,q.converted_project_id,coalesce(nullif(p_conversion->>'owner_id','')::uuid,p.owner_id,auth.uid())
    into org,existing_project,assigned
    from public.proposals q join public.prospects p on p.id=q.prospect_id and p.organization_id=q.organization_id
    where q.id=p_proposal_id and private.has_org_permission(q.organization_id,'quotes.view')
      and private.has_org_permission(q.organization_id,'crm.view') and private.has_org_permission(q.organization_id,'crm.write')
      and private.has_org_permission(q.organization_id,'clients.view') and private.has_org_permission(q.organization_id,'clients.write')
    for update of q,p;
  if not found then
    raise exception 'Propuesta no disponible para la conversión.' using errcode='42501';
  end if;
  if (create_project or existing_project is not null) and not private.has_org_permission(org,'projects.view') then
    raise exception 'Sin acceso a proyectos.' using errcode='42501';
  end if;
  if create_project and existing_project is null and not exists(
    select 1 from public.memberships m join public.profiles pr on pr.id=m.user_id
    where m.organization_id=org and m.user_id=assigned and m.active and pr.active
  ) then
    raise exception 'Seleccioná un responsable activo de la empresa.' using errcode='23514';
  end if;
  return private.convert_accepted_proposal(p_proposal_id,p_conversion);
end $$;
revoke all on function public.convert_accepted_proposal(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.convert_accepted_proposal(uuid,jsonb) to authenticated;
commit;

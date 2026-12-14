-- Separate HR job titles from ERP access roles.
alter table public.staff_catalog drop constraint staff_catalog_kind_check,
  add constraint staff_catalog_kind_check check(kind in ('position','title','branch','cost_center')),
  add column active boolean not null default true,
  add column revision integer not null default 1;
grant update(label,description,active) on public.staff_catalog to authenticated;
create function private.can_configure_hr(company uuid) returns boolean language sql stable security invoker set search_path='' as $$
  select private.has_org_role(company,array['owner','admin']) and
    private.has_org_permission(company,'employees.view') and private.has_org_permission(company,'employees.write')
$$;
revoke all on function private.can_configure_hr(uuid) from public,anon;
grant execute on function private.can_configure_hr(uuid) to authenticated;
alter policy staff_catalog_add on public.staff_catalog with check(private.can_configure_hr(organization_id));
create policy staff_catalog_update on public.staff_catalog for update to authenticated
  using(private.can_configure_hr(organization_id)) with check(private.can_configure_hr(organization_id));
create function private.catalog_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  new.revision:=old.revision+1;
  return new;
end $$;
revoke all on function private.catalog_revision() from public,anon,authenticated;
create trigger staff_revision before update on public.staff_catalog for each row execute function private.catalog_revision();

alter table public.employees
  add column position_id uuid,
  add column title_id uuid,
  add column photo_path text,
  add foreign key (organization_id,position_id) references public.staff_catalog(organization_id,id),
  add foreign key (organization_id,title_id) references public.staff_catalog(organization_id,id),
  add check(photo_path is null or photo_path ~ ('^'||organization_id::text||'/[0-9a-f-]{36}[.]jpg$'));
create index employees_position on public.employees(organization_id,position_id);
create index employees_title on public.employees(organization_id,title_id);
create unique index employees_photo on public.employees(photo_path) where photo_path is not null;
grant insert(position_id,title_id,photo_path),update(position_id,title_id,photo_path) on public.employees to authenticated;

create or replace function private.staff_links() returns trigger language plpgsql security invoker set search_path='' as $$
declare link record;
begin
  for link in select * from (values
    ('branch',new.branch_id,old.branch_id),
    ('cost_center',new.cost_center_id,old.cost_center_id),
    ('title',new.title_id,old.title_id),
    ('position',new.position_id,old.position_id)
  ) as links(kind,id,prior) loop
    if link.id is not null and (tg_op='INSERT' or link.id is distinct from link.prior) and
      not exists(select 1 from public.staff_catalog c where c.organization_id=new.organization_id
        and c.id=link.id and c.kind=link.kind and c.active) then
      raise exception 'invalid_catalog_entry' using errcode='23514';
    end if;
  end loop;
  if new.profile_id is not null and (tg_op='INSERT' or new.profile_id is distinct from old.profile_id)
     and not exists(select 1 from public.memberships m join public.profiles p on p.id=m.user_id
       where m.organization_id=new.organization_id and m.user_id=new.profile_id and m.active and p.active) then
    raise exception 'invalid_profile' using errcode='23514';
  end if;
  return new;
end $$;
drop trigger employee_links on public.employees;
create trigger employee_links before insert or update of profile_id,branch_id,cost_center_id,title_id,position_id
  on public.employees for each row execute function private.staff_links();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('staff-portraits','staff-portraits',false,262144,array['image/jpeg']);
create function private.staff_photo_access(object_name text,writing boolean)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare company uuid;
begin
  if object_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$' then return false; end if;
  company:=split_part(object_name,'/',1)::uuid;
  return private.has_org_permission(company,'employees.view')
    and (not writing or private.has_org_permission(company,'employees.write'));
exception when invalid_text_representation then return false;
end $$;
revoke all on function private.staff_photo_access(text,boolean) from public,anon;
grant execute on function private.staff_photo_access(text,boolean) to authenticated;
create policy staff_photo_read on storage.objects for select to authenticated
  using(bucket_id='staff-portraits' and private.staff_photo_access(name,false));
create policy staff_photo_add on storage.objects for insert to authenticated
  with check(bucket_id='staff-portraits' and private.staff_photo_access(name,true));
create policy staff_photo_remove on storage.objects for delete to authenticated
  using(bucket_id='staff-portraits' and private.staff_photo_access(name,true)
    and not exists(select 1 from public.employees e where e.photo_path=objects.name));

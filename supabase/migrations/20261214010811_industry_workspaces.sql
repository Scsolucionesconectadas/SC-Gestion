-- SC Gestión. Internal pilot, no automatic enrollment, invoicing or charges.
create extension if not exists btree_gist with schema extensions;
set search_path = pg_catalog, public, extensions;

insert into public.permission_catalog(code,module,label,position) values
  ('agenda.view','Agenda','Consultar turnos y reservas',200),
  ('agenda.write','Agenda','Gestionar turnos y reservas',201),
  ('orders.view','Órdenes','Consultar órdenes',202),
  ('orders.write','Órdenes','Gestionar órdenes',203),
  ('stock.view','Inventario','Consultar existencias',204),
  ('stock.write','Inventario','Registrar productos y movimientos',205),
  ('sales.view','Ventas','Consultar ventas',206),
  ('sales.write','Ventas','Registrar ventas',207);

-- New modules require explicit delegation to team members. Owners already have permissions.
create function private.distinct_keys(keys text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_ndims(keys),1)=1 and
         cardinality(keys)=(select count(distinct k) from unnest(keys) k)
$$;
revoke all on function private.distinct_keys(text[]) from public,anon;
grant execute on function private.distinct_keys(text[]) to authenticated;

create table public.industry_profiles (
  organization_id uuid primary key references public.organizations on delete cascade,
  sectors text[] not null default '{}',
  modules text[] not null default '{}',
  included text[] not null default array['agenda','orders','stock','sales'],
  revision integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  check (cardinality(sectors)<=4 and private.distinct_keys(sectors) and sectors <@ array[
    'beauty','cosmetics','wine','services','office','appointments','health','ophthalmology','practice',
    'dentistry','physio','psychology','nutrition','hotels','realty','materials','food','education','tires',
    'survey','logistics','workshops','accounting','construction','automation','maintenance','wholesale',
    'agro','cleaning','installers','vet','gym','equipment','legal','architecture','marketing','software',
    'retail','manufacturing','rentals','events','telecom']),
  check (included <@ array['agenda','orders','stock','sales'] and private.distinct_keys(included)),
  check (modules <@ included and private.distinct_keys(modules)),
  check (not ('sales'=any(modules)) or 'stock'=any(modules)),
  check (cardinality(modules)=0 or cardinality(sectors)>0)
);

create table public.industry_history (
  organization_id uuid references public.organizations on delete cascade,
  revision integer not null,
  sectors text[] not null,
  modules text[] not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null,
  primary key(organization_id,revision)
);

alter table public.industry_profiles enable row level security;
alter table public.industry_history enable row level security;
revoke all on public.industry_profiles,public.industry_history from public,anon,authenticated;
grant select on public.industry_profiles,public.industry_history to authenticated;
grant update(sectors,modules) on public.industry_profiles to authenticated;
create policy profile_read on public.industry_profiles for select to authenticated
  using (private.is_org_member(organization_id));
create policy profile_owner on public.industry_profiles for update to authenticated
  using (private.has_org_role(organization_id,array['owner']))
  with check (private.has_org_role(organization_id,array['owner']));
create policy history_owner on public.industry_history for select to authenticated
  using (private.has_org_role(organization_id,array['owner']));

insert into public.industry_profiles(organization_id) select id from public.organizations;
create function private.init_industry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.industry_profiles(organization_id) values(new.id);
  return new;
end $$;
revoke all on function private.init_industry() from public,anon,authenticated;
create trigger init_industry after insert on public.organizations
  for each row execute function private.init_industry();

create function private.log_industry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.revision := old.revision+1;
  new.updated_at := now();
  new.updated_by := auth.uid();
  insert into public.industry_history(organization_id,revision,sectors,modules,updated_by,updated_at)
    values(new.organization_id,new.revision,new.sectors,new.modules,new.updated_by,new.updated_at);
  return new;
end $$;
revoke all on function private.log_industry() from public,anon,authenticated;
create trigger log_industry before update of sectors,modules,included on public.industry_profiles
  for each row execute function private.log_industry();

create function private.module_access(org uuid, feature text, writing boolean default false)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists(
    select 1 from public.industry_profiles p
    where p.organization_id=org and feature=any(p.modules) and feature=any(p.included)
      and private.has_org_permission(org,feature||'.view')
      and (not writing or private.has_org_permission(org,feature||'.write'))
      and (feature not in ('orders','agenda') or private.has_org_permission(org,'clients.view'))
      and (feature <> 'sales' or private.has_org_permission(org,'stock.view'))
  )
$$;
revoke all on function private.module_access(uuid,text,boolean) from public,anon;
grant execute on function private.module_access(uuid,text,boolean) to authenticated;

-- Wall clock of the business, one resource per slot. [start,end) permits adjacent visits.
create table public.service_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  kind text not null check(kind in ('agenda','orders')),
  client_id uuid not null,
  foreign key(client_id,organization_id) references public.clients(id,organization_id),
  title text not null check(char_length(btrim(title)) between 1 and 100),
  resource text not null check(char_length(btrim(resource)) between 1 and 64),
  starts_at timestamp(0) not null check(isfinite(starts_at)),
  minutes integer not null check(minutes between 5 and 720),
  status text not null default 'new',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  exclude using gist (
    organization_id with =, (lower(btrim(resource))) with =,
    (tsrange(starts_at, starts_at + minutes * interval '1 minute','[)')) with &&
  ) where (kind='agenda' and status <> 'cancelled')
);
create index service_jobs_by_company on public.service_jobs(organization_id,kind,starts_at);
create index service_jobs_client on public.service_jobs(client_id,organization_id);
alter table public.service_jobs enable row level security;
revoke all on public.service_jobs from public,anon,authenticated;
grant select,insert(id,organization_id,kind,client_id,title,resource,starts_at,minutes),
  update(status) on public.service_jobs to authenticated;
create policy jobs_read on public.service_jobs for select to authenticated
  using(private.module_access(organization_id,kind));
create policy jobs_new on public.service_jobs for insert to authenticated
  with check(private.module_access(organization_id,kind,true) and status='new'
    and exists(select 1 from public.clients c where c.id=client_id and c.organization_id=service_jobs.organization_id and c.status='active'));
create policy jobs_edit on public.service_jobs for update to authenticated
  using(private.module_access(organization_id,kind,true))
  with check(private.module_access(organization_id,kind,true));

create function private.check_job_step() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not (
    (new.status='cancelled' and old.status in ('new','confirmed','started','ready','arrived'))
    or (old.kind='agenda' and (old.status,new.status) in
       (('new','confirmed'),('confirmed','arrived'),('confirmed','done'),('arrived','done')))
    or (old.kind='orders' and (old.status,new.status) in (('new','started'),('started','ready'),('ready','done')))
  ) then raise exception 'invalid_job_transition' using errcode='23514'; end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function private.check_job_step() from public,anon,authenticated;
create trigger check_job before update of status on public.service_jobs
  for each row execute function private.check_job_step();

-- A SKU + lot identifies one stock position. Balances are derived exclusively from movements.
create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  sku text not null check(char_length(btrim(sku)) between 1 and 40),
  name text not null check(char_length(btrim(name)) between 1 and 100),
  variant text not null default '' check(char_length(variant)<=100),
  lot text not null default '' check(char_length(lot)<=48),
  expires_on date,
  minimum integer not null default 0 check(minimum between 0 and 1000000),
  units integer not null default 0 check(units>=0),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(id,organization_id)
);
create unique index stock_position on public.stock_items(organization_id,lower(btrim(sku)),lower(btrim(lot)));
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  item_id uuid not null,
  foreign key(item_id,organization_id) references public.stock_items(id,organization_id),
  kind text not null check(kind in ('in','out','sale')),
  units integer not null check(units between 1 and 1000000),
  unit_price numeric(12,2),
  currency text check(currency ~ '^[A-Z]{3}$'),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check(case when kind='sale' then currency is not null and unit_price is not null and unit_price>0 and unit_price<'Infinity'::numeric
    else currency is null and unit_price is null end)
);
create index stock_movements_company on public.stock_movements(organization_id,created_at desc);
create index stock_movements_item on public.stock_movements(item_id,organization_id);
alter table public.stock_items enable row level security;
alter table public.stock_movements enable row level security;
revoke all on public.stock_items,public.stock_movements from public,anon,authenticated;
grant select on public.stock_items,public.stock_movements to authenticated;
grant insert(id,organization_id,sku,name,variant,lot,expires_on,minimum) on public.stock_items to authenticated;
grant insert(id,organization_id,item_id,kind,units,unit_price,currency) on public.stock_movements to authenticated;
create policy items_read on public.stock_items for select to authenticated
  using(private.module_access(organization_id,'stock'));
create policy items_add on public.stock_items for insert to authenticated
  with check(private.module_access(organization_id,'stock',true) and units=0);
create policy moves_read on public.stock_movements for select to authenticated
  using(private.module_access(organization_id,case when kind='sale' then 'sales' else 'stock' end));
create policy moves_add on public.stock_movements for insert to authenticated
  with check(private.module_access(organization_id,case when kind='sale' then 'sales' else 'stock' end,true)
    and (kind<>'sale' or currency=(select o.default_currency from public.organizations o where o.id=organization_id)));

-- AFTER INSERT runs after RLS. The single conditional update serializes concurrent withdrawals.
create function private.post_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare delta integer := case when new.kind='in' then new.units else -new.units end;
begin
  update public.stock_items set units=units+delta
    where id=new.item_id and organization_id=new.organization_id and units+delta>=0;
  if not found then raise exception 'insufficient_stock' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function private.post_stock() from public,anon,authenticated;
create trigger post_stock after insert on public.stock_movements
  for each row execute function private.post_stock();

alter publication supabase_realtime add table public.industry_profiles;
reset search_path;

-- Rates are append-only. Approved entries retain their first applicable rate.
create function private.read_project_costs(company uuid) returns boolean language sql stable security invoker set search_path='' as $$
  select private.has_org_role(company,array['owner']) and private.has_org_permission(company,'projects.view')
    and private.has_org_permission(company,'billing.view')
$$;
revoke all on function private.read_project_costs(uuid) from public,anon;
grant execute on function private.read_project_costs(uuid) to authenticated;

create table public.project_hour_rates(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  currency text not null check(currency in ('ARS','USD')),
  valid_from date not null check(isfinite(valid_from)),
  hourly_cost numeric(12,2) not null check(hourly_cost>0 and hourly_cost<10000000000),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  unique(organization_id,user_id,currency,valid_from),
  unique(organization_id,id)
);
create table public.project_time_costs(
  organization_id uuid not null,
  entry_id uuid primary key references public.project_time_entries(id) on delete cascade,
  project_id uuid not null,
  rate_id uuid not null,
  currency text not null,
  amount numeric(14,2) not null,
  assigned_at timestamptz not null default clock_timestamp(),
  foreign key(project_id,organization_id) references public.projects(id,organization_id) on delete cascade,
  foreign key(organization_id,rate_id) references public.project_hour_rates(organization_id,id) on delete cascade
);
create index project_time_costs_project on public.project_time_costs(organization_id,project_id,entry_id);
create index project_time_rates_lookup on public.project_time_entries(organization_id,user_id,work_date) where review_state='approved';
alter table public.project_hour_rates enable row level security;
alter table public.project_time_costs enable row level security;
revoke all on public.project_hour_rates,public.project_time_costs from public,anon,authenticated;
grant select on public.project_hour_rates,public.project_time_costs to authenticated;
grant insert(organization_id,user_id,currency,valid_from,hourly_cost) on public.project_hour_rates to authenticated;
create policy owner_read_rates on public.project_hour_rates for select to authenticated
  using(private.read_project_costs(organization_id));
create policy owner_read_costs on public.project_time_costs for select to authenticated
  using(private.read_project_costs(organization_id));
create policy owner_add_rates on public.project_hour_rates for insert to authenticated with check(
  private.read_project_costs(organization_id) and private.has_org_permission(organization_id,'billing.write')
  and exists(select 1 from public.memberships m where m.organization_id=project_hour_rates.organization_id
    and m.user_id=project_hour_rates.user_id and m.active)
);

create function private.price_approved_time() returns trigger language plpgsql security definer set search_path='' as $$
declare target_entry uuid; chosen_currency text; first_day date;
begin
  if tg_table_name='project_time_entries' then
    target_entry:=new.id;
  else
    first_day:=new.valid_from;
    chosen_currency:=new.currency;
  end if;
  -- Serialize concurrent approvals and rate additions for this person only.
  perform pg_advisory_xact_lock(hashtextextended(new.organization_id::text||'/'||new.user_id::text,17));
  insert into public.project_time_costs(organization_id,entry_id,project_id,rate_id,currency,amount)
    select e.organization_id,e.id,e.project_id,rate.id,p.currency,round(e.hours*rate.hourly_cost,2)
    from public.project_time_entries e
    join public.projects p on p.id=e.project_id and p.organization_id=e.organization_id
    cross join lateral (
      select r.id,r.hourly_cost from public.project_hour_rates r
      where r.organization_id=e.organization_id and r.user_id=e.user_id and r.currency=p.currency
        and r.valid_from<=e.work_date order by r.valid_from desc limit 1
    ) rate
    where e.organization_id=new.organization_id and e.user_id=new.user_id and e.review_state='approved'
      and (target_entry is null or e.id=target_entry)
      and (first_day is null or (e.work_date>=first_day and p.currency=chosen_currency))
      and not exists(select 1 from public.project_time_costs c where c.entry_id=e.id)
    on conflict(entry_id) do nothing;
  return new;
end $$;
revoke all on function private.price_approved_time() from public,anon,authenticated;
create trigger cost_on_review after update of review_state on public.project_time_entries
  for each row when (new.review_state='approved' and old.review_state<>'approved')
  execute function private.price_approved_time();
create trigger cost_on_rate after insert on public.project_hour_rates
  for each row execute function private.price_approved_time();

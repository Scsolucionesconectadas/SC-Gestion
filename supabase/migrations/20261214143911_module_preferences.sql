-- Preserve existing installations. Optional switches are independent of membership permissions.
alter table public.industry_profiles
  add column agenda_minutes integer not null default 30 check(agenda_minutes between 5 and 720),
  add column orders_minutes integer not null default 60 check(orders_minutes between 5 and 720),
  add column stock_minimum integer not null default 0 check(stock_minimum between 0 and 1000000),
  add column stock_depot text not null default 'Principal' check(length(trim(stock_depot)) between 1 and 60),
  add column sales_quantity integer not null default 1 check(sales_quantity between 1 and 1000000),
  add column pos_register text not null default 'Mostrador' check(length(trim(pos_register)) between 1 and 50),
  add column pos_enabled boolean not null default true,
  add column purchases_enabled boolean not null default true,
  add column purchase_days integer not null default 0 check(purchase_days between 0 and 365),
  add column purchase_offers integer not null default 1 check(purchase_offers between 1 and 5);
grant update(agenda_minutes,orders_minutes,stock_minimum,stock_depot,sales_quantity,
  pos_register,pos_enabled,purchases_enabled,purchase_days,purchase_offers) on public.industry_profiles to authenticated;
alter table public.industry_history add column preferences jsonb;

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
        'purchase_days',new.purchase_days,'purchase_offers',new.purchase_offers));
  return new;
end $$;
create or replace trigger log_industry before update of sectors,modules,included,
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

create function private.check_shift_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.industry_profiles where organization_id=new.organization_id
    and pos_enabled and 'sales'=any(modules) for share;
  if not found then raise exception 'module_inactive' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function private.check_shift_profile() from public,anon,authenticated;
create trigger check_shift_profile before insert on public.pos_sessions for each row execute function private.check_shift_profile();

create function private.check_purchase_approval() returns trigger
language plpgsql security definer set search_path='' as $$
declare needed integer;
begin
  select purchase_offers into strict needed from public.industry_profiles
    where organization_id=new.organization_id for share;
  if (select count(*) from public.purchase_quotes q join public.suppliers s on q.supplier_id=s.id
    where q.order_id=new.id and s.active)<needed then
    raise exception 'missing_quotes' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.check_purchase_approval() from public,anon,authenticated;
create trigger check_purchase_approval before update of status on public.purchase_orders
  for each row when(old.status='requested' and new.status='approved') execute function private.check_purchase_approval();

alter policy limits_write on public.purchase_limits
  using(private.has_org_role(organization_id,array['owner']) and private.has_org_permission(organization_id,'purchases.view'))
  with check(private.has_org_role(organization_id,array['owner']) and private.has_org_permission(organization_id,'purchases.view'));

-- Seed guided accounts only. Preserve the settings of existing organizations.
create or replace function public.create_guided_organization(new_name text,new_slug text,new_currency text,
    activity text,features text[]) returns uuid language plpgsql security invoker set search_path='' as $$
declare org uuid;
begin
  org:=public.create_organization(new_name,new_slug,new_currency);
  update public.industry_profiles set sectors=array[activity],modules=features,
    purchases_enabled='stock'=any(features),pos_enabled='sales'=any(features)
    where organization_id=org;
  if not found then raise exception 'profile_unavailable'; end if;
  return org;
end $$;

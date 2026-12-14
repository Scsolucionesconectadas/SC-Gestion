-- Existing positions stay in Principal with their original IDs and quantities.
alter table public.stock_items add column depot text not null default 'Principal'
  check(char_length(trim(depot)) between 1 and 60 and depot=trim(depot));
grant insert(depot) on public.stock_items to authenticated;
create unique index stock_depot_position on public.stock_items(
  organization_id,lower(trim(sku)),lower(trim(lot)),lower(trim(depot)));
drop index public.stock_position;

alter table public.stock_movements add column reason text,
  add column counted_before integer, add column counted_after integer,
  add column transfer_id uuid, add column peer_depot text;
create unique index stock_transfer_side on public.stock_movements(organization_id,transfer_id,kind)
  where transfer_id is not null;
-- Adjustment and transfer metadata is outside the direct INSERT grant.
create function private.stock_control(team uuid,target uuid,expected integer,operation text,
  quantity integer,note text,destination text,event_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare src public.stock_items; dest public.stock_items; delta integer; place text:=trim(destination);
begin
  if not private.module_access(team,'stock',true) then
    raise exception 'stock_permission' using errcode='42501';
  end if;
  if quantity is null or quantity<0 or event_id is null or note is null or char_length(trim(note)) not between 3 and 160 then
    raise exception 'stock_values' using errcode='23514';
  end if;
  if operation='transfer' then
    perform pg_advisory_xact_lock(hashtextextended('transfer:'||team::text,0));
  end if;
  select * into src from public.stock_items where id=target and organization_id=team for update;
  if not found or src.units is distinct from expected then raise exception 'balance_changed' using errcode='40001'; end if;
  if operation='count' then
    delta:=quantity-src.units;
    if delta=0 or abs(delta)>1000000 then raise exception 'count_difference' using errcode='23514'; end if;
    insert into public.stock_movements(id,organization_id,item_id,kind,units,reason,counted_before,counted_after)
      values(event_id,team,target,case when delta>0 then 'in' else 'out' end,abs(delta),trim(note),src.units,quantity);
  elsif operation='transfer' then
    if quantity not between 1 and least(src.units,1000000) or place is null or char_length(place) not between 1 and 60
       or lower(place)=lower(src.depot) then raise exception 'transfer_values' using errcode='23514'; end if;
    insert into public.stock_items(organization_id,sku,name,variant,lot,expires_on,depot)
      values(team,src.sku,src.name,src.variant,src.lot,src.expires_on,place) on conflict do nothing;
    select * into strict dest from public.stock_items where organization_id=team
      and lower(trim(sku))=lower(trim(src.sku)) and lower(trim(lot))=lower(trim(src.lot))
      and lower(trim(depot))=lower(place) for update;
    if dest.expires_on is distinct from src.expires_on or dest.variant<>src.variant or dest.name<>src.name then
      raise exception 'different_product' using errcode='23514';
    end if;
    insert into public.stock_movements(id,organization_id,item_id,kind,units,reason,transfer_id,peer_depot)
      values(event_id,team,target,'out',quantity,trim(note),event_id,dest.depot),
            (gen_random_uuid(),team,dest.id,'in',quantity,trim(note),event_id,src.depot);
  else raise exception 'unknown_stock_action' using errcode='23514';
  end if;
end $$;
create function public.stock_control(team uuid,target uuid,expected integer,operation text,
  quantity integer,note text,destination text,event_id uuid) returns void
language sql security invoker set search_path='' as $$
  select private.stock_control(team,target,expected,operation,quantity,note,destination,event_id)
$$;
revoke all on function private.stock_control(uuid,uuid,integer,text,integer,text,text,uuid),
  public.stock_control(uuid,uuid,integer,text,integer,text,text,uuid) from public,anon;
grant execute on function private.stock_control(uuid,uuid,integer,text,integer,text,text,uuid),
  public.stock_control(uuid,uuid,integer,text,integer,text,text,uuid) to authenticated;

create function private.enforce_sale_expiry() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from public.stock_items i join public.organizations o on o.id=i.organization_id
    where i.organization_id=new.organization_id and i.id=new.item_id
      and i.expires_on<(now() at time zone coalesce(o.timezone,'America/Argentina/Buenos_Aires'))::date) then
    raise exception 'lot_expired' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.enforce_sale_expiry() from public,anon,authenticated;
create trigger enforce_sale_expiry after insert on public.stock_movements
  for each row when(new.kind='sale') execute function private.enforce_sale_expiry();

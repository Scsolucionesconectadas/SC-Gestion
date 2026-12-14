-- Prices, tills and receipts belong to one tenant. Amounts are integer cents.
insert into public.permission_catalog(code,module,label,position) values
  ('pos.use','Punto de venta','Operar caja y consultar turnos propios',260),
  ('pos.discount','Punto de venta','Aplicar descuentos',261),
  ('pos.refund','Punto de venta','Registrar devoluciones',262),
  ('pos.manage','Punto de venta','Administrar precios y consultar todas las cajas',263);

create table public.pos_catalog (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations,
  item_id uuid not null,
  foreign key(item_id,organization_id) references public.stock_items(id,organization_id),
  currency text not null check(currency ~ '^[A-Z]{3}$'),
  price bigint not null check(price between 1 and 999999999999),
  photo text check(length(photo)<=24576 and photo ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$'),
  unique(organization_id,item_id,currency)
);

create table public.pos_sessions (
  id uuid primary key,
  organization_id uuid not null references public.organizations,
  cashier uuid not null default auth.uid() references public.profiles,
  register text not null check(length(register) between 1 and 50),
  currency text not null check(currency ~ '^[A-Z]{3}$'),
  opened_at timestamptz not null default now(),
  opening bigint not null check(opening between 0 and 99999999999999),
  cash bigint not null default 0,
  card bigint not null default 0,
  transfer bigint not null default 0,
  revision int not null default 0,
  closed_at timestamptz,
  counted bigint check(counted between 0 and 99999999999999),
  note text not null default '' check(length(note)<=240),
  check((closed_at is null)=(counted is null)),
  check(opening+cash between 0 and 99999999999999 and abs(card)<=99999999999999 and abs(transfer)<=99999999999999),
  unique(id,organization_id)
);
create unique index pos_open_cashier on public.pos_sessions(organization_id,cashier) where closed_at is null;
create unique index pos_open_register on public.pos_sessions(organization_id,lower(register)) where closed_at is null;
create index pos_session_history on public.pos_sessions(organization_id,opened_at desc);

create table public.pos_tickets (
  id uuid primary key,
  organization_id uuid not null references public.organizations,
  session_id uuid not null,
  foreign key(session_id,organization_id) references public.pos_sessions(id,organization_id),
  cashier uuid not null default auth.uid() references public.profiles,
  created_at timestamptz not null default now(),
  currency text not null check(currency ~ '^[A-Z]{3}$'),
  lines jsonb not null check(jsonb_array_length(lines) between 1 and 50),
  discount int not null check(discount between 0 and 99),
  cash bigint not null check(cash>=0),
  card bigint not null check(card>=0),
  transfer bigint not null check(transfer>=0),
  total bigint not null check(total=cash+card+transfer and total between 1 and 99999999999999),
  refund_of uuid unique,
  refunded_at timestamptz,
  reason text not null default '' check(length(reason)<=240),
  unique(id,organization_id),
  foreign key(refund_of,organization_id) references public.pos_tickets(id,organization_id)
);
create index pos_ticket_history on public.pos_tickets(organization_id,created_at desc);
create index pos_session_sales on public.pos_tickets(session_id,organization_id);
alter table public.stock_movements add column ticket_id uuid,
  add foreign key(ticket_id,organization_id) references public.pos_tickets(id,organization_id);
create index stock_ticket on public.stock_movements(ticket_id,organization_id) where ticket_id is not null;

alter table public.pos_catalog enable row level security;
alter table public.pos_sessions enable row level security;
alter table public.pos_tickets enable row level security;
revoke all on public.pos_catalog,public.pos_sessions,public.pos_tickets from public,anon,authenticated;
grant select on public.pos_catalog,public.pos_sessions,public.pos_tickets to authenticated;
create policy pos_prices on public.pos_catalog for select to authenticated using (
  private.module_access(organization_id,'sales') and private.has_org_permission(organization_id,'pos.use'));
create policy pos_shifts on public.pos_sessions for select to authenticated using (
  private.module_access(organization_id,'sales') and private.has_org_permission(organization_id,'pos.use')
  and (cashier=(select auth.uid()) or private.has_org_permission(organization_id,'pos.manage')));
create policy pos_receipts on public.pos_tickets for select to authenticated using (
  private.module_access(organization_id,'sales') and private.has_org_permission(organization_id,'pos.use')
  and (cashier=(select auth.uid()) or private.has_org_permission(organization_id,'pos.manage')));

-- Locked session revisions prevent a repeated submit or a close based on old cash.
create function private.pos_step(team uuid,action text,shift_id uuid,event_id uuid,expected int,payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); cur text; s public.pos_sessions; original public.pos_tickets;
  entry jsonb; snapshot jsonb:='[]'; product public.stock_items; rate bigint; qty int;
  amt bigint:=0; bank bigint; credit bigint; bills bigint; counted_amount bigint;
  percent_off int:=coalesce((payload->>'discount')::int,0); sign int:=1;
  memo text:=trim(coalesce(payload->>'note',''));
begin
  if actor is null or private.module_access(team,'sales',true) is not true
    or private.has_org_permission(team,'pos.use') is not true then
    raise exception 'not_allowed' using errcode='42501';
  end if;
  select default_currency into strict cur from public.organizations where id=team for share;
  if jsonb_typeof(payload) is distinct from 'object' or event_id is null then
    raise exception 'bad_payload' using errcode='23514';
  end if;
  if action='price' then
    if private.has_org_permission(team,'pos.manage') is not true then raise exception 'not_allowed' using errcode='42501'; end if;
    if payload->>'currency' is distinct from cur or not exists(select 1 from public.stock_items
      where organization_id=team and id=(payload->>'item_id')::uuid) then raise exception 'bad_product' using errcode='23514'; end if;
    insert into public.pos_catalog(organization_id,item_id,currency,price,photo)
      values(team,(payload->>'item_id')::uuid,cur,(payload->>'price')::bigint,payload->>'photo')
      on conflict(organization_id,item_id,currency) do update set price=excluded.price,photo=excluded.photo;
    return;
  elsif action='open' then
    if payload->>'currency' is distinct from cur then raise exception 'currency_changed' using errcode='40001'; end if;
    insert into public.pos_sessions(id,organization_id,register,currency,opening)
      values(event_id,team,trim(payload->>'register'),cur,(payload->>'opening')::bigint);
    return;
  end if;
  select * into s from public.pos_sessions where id=shift_id and organization_id=team and cashier=actor
    and closed_at is null for update;
  if not found or s.revision is distinct from expected then raise exception 'shift_changed' using errcode='40001'; end if;
  if action='close' then
    counted_amount:=(payload->>'counted')::bigint;
    if counted_amount is null or (counted_amount<>s.opening+s.cash and length(memo)<3) then
      raise exception 'count_reason' using errcode='23514';
    end if;
    update public.pos_sessions set counted=counted_amount,closed_at=now(),note=memo,revision=revision+1 where id=s.id;
    return;
  end if;
  if cur<>s.currency then raise exception 'currency_changed' using errcode='40001'; end if;
  if action='refund' then
    if private.has_org_permission(team,'pos.refund') is not true then raise exception 'not_allowed' using errcode='42501'; end if;
    select * into original from public.pos_tickets where id=(payload->>'ticket')::uuid and organization_id=team
      and refund_of is null and currency=cur and (cashier=actor or private.has_org_permission(team,'pos.manage')) for update;
    if not found or length(memo)<3 or original.refunded_at is not null then
      raise exception 'invalid_return' using errcode='23514';
    end if;
    snapshot:=original.lines; amt:=original.total; percent_off:=original.discount;
    bills:=original.cash; credit:=original.card; bank:=original.transfer; sign:=-1;
    if bills>s.opening+s.cash then raise exception 'cash_short' using errcode='23514'; end if;
    -- Let the original cashier see the final state even if a manager handles the return.
    update public.pos_tickets set refunded_at=now() where id=original.id;
  elsif action='sale' then
    if percent_off<>0 and private.has_org_permission(team,'pos.discount') is not true then
      raise exception 'not_allowed' using errcode='42501';
    end if;
    if percent_off not between 0 and 99 or jsonb_typeof(payload->'lines') is distinct from 'array'
      or jsonb_array_length(payload->'lines') not between 1 and 50 then raise exception 'bad_cart' using errcode='23514'; end if;
    -- Lock positions in deterministic order. Never accept prices or labels supplied by the cashier.
    for entry in select value from jsonb_array_elements(payload->'lines') order by (value->>'item_id')::uuid loop
      qty:=(entry->>'units')::int;
      select * into product from public.stock_items where id=(entry->>'item_id')::uuid and organization_id=team for update;
      if not found or qty is null or qty not between 1 and 1000000 or qty>product.units then
        raise exception 'insufficient_stock' using errcode='23514';
      end if;
      if snapshot @> jsonb_build_array(jsonb_build_object('item_id',product.id)) then raise exception 'duplicate_line' using errcode='23514'; end if;
      select price into rate from public.pos_catalog where organization_id=team and item_id=product.id and currency=cur for share;
      if not found or rate is distinct from (entry->>'price')::bigint then raise exception 'price_changed' using errcode='40001'; end if;
      rate:=round(rate::numeric*(100-percent_off)/100);
      if rate<1 or amt+qty*rate>99999999999999 then raise exception 'amount_range' using errcode='23514'; end if;
      amt:=amt+qty*rate;
      snapshot:=snapshot||jsonb_build_object('item_id',product.id,'name',product.name,'sku',product.sku,
        'variant',product.variant,'lot',product.lot,'depot',product.depot,'units',qty,'price',rate);
    end loop;
    bills:=(payload->>'cash')::bigint; credit:=(payload->>'card')::bigint; bank:=(payload->>'transfer')::bigint;
    if bills+credit+bank is distinct from amt or least(bills,credit,bank)<0 then raise exception 'payment_mismatch' using errcode='23514'; end if;
    memo:='';
  else raise exception 'bad_action' using errcode='23514';
  end if;
  insert into public.pos_tickets(id,organization_id,session_id,currency,lines,discount,cash,card,transfer,total,refund_of,reason)
    values(event_id,team,s.id,cur,snapshot,percent_off,bills,credit,bank,amt,original.id,memo);
  for entry in select value from jsonb_array_elements(snapshot) order by (value->>'item_id')::uuid loop
    insert into public.stock_movements(organization_id,item_id,kind,units,unit_price,currency,ticket_id,reason)
      values(team,(entry->>'item_id')::uuid,case when sign=1 then 'sale' else 'in' end,(entry->>'units')::int,
        case when sign=1 then (entry->>'price')::numeric/100 end,case when sign=1 then cur end,event_id,
        case when sign=-1 then 'Devolución en caja' else 'Punto de venta' end);
  end loop;
  update public.pos_sessions set cash=cash+sign*bills,card=card+sign*credit,transfer=transfer+sign*bank,
    revision=revision+1 where id=s.id;
end $$;
create function public.pos_step(team uuid,action text,shift_id uuid,event_id uuid,expected int,payload jsonb)
returns void language sql security invoker set search_path='' as $$
  select private.pos_step(team,action,shift_id,event_id,expected,payload)
$$;
revoke all on function private.pos_step(uuid,text,uuid,uuid,int,jsonb),public.pos_step(uuid,text,uuid,uuid,int,jsonb) from public,anon;
grant execute on function private.pos_step(uuid,text,uuid,uuid,int,jsonb),public.pos_step(uuid,text,uuid,uuid,int,jsonb) to authenticated;

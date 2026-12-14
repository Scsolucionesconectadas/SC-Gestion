-- One request identifies one service or stock position. Multiple competing bids.
insert into public.permission_catalog(code,module,label,position) values
  ('purchases.view','Compras','Consultar compras y proveedores',250),
  ('purchases.write','Compras','Gestionar proveedores, solicitudes y ofertas',251),
  ('purchases.approve','Compras','Aprobar y cancelar órdenes de compra',252),
  ('purchases.receive','Compras','Confirmar recepciones de compras',253);

create table public.suppliers(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  name text not null check(char_length(trim(name)) between 2 and 120),
  contact text not null default '' check(char_length(contact)<=100),
  email text not null default '' check(char_length(email)<=200),
  phone text not null default '' check(char_length(phone)<=50),
  tax_id text not null default '' check(char_length(tax_id)<=40),
  terms_days integer not null default 30 check(terms_days between 0 and 365),
  active boolean not null default true,
  unique(id,organization_id)
);
create unique index supplier_name_per_company on public.suppliers(organization_id,lower(trim(name)));
create unique index supplier_tax_per_company on public.suppliers(organization_id,lower(trim(tax_id))) where trim(tax_id)<>'';
create table public.purchase_limits(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations on delete cascade,
  ars numeric(14,2) check(ars>=0 and ars<1000000000000),
  usd numeric(14,2) check(usd>=0 and usd<1000000000000)
);
create table public.purchase_orders(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  subject text not null check(char_length(trim(subject)) between 2 and 120),
  quantity integer not null check(quantity between 1 and 1000000),
  currency text not null check(currency in ('ARS','USD')),
  project_id uuid,
  item_id uuid,
  required_on date not null,
  status text not null default 'requested' check(status in ('requested','approved','partial','received','cancelled')),
  received integer not null default 0 check(received between 0 and quantity),
  revision integer not null default 1,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  quote_id uuid,
  number bigint,
  approved_on date,
  approved_by uuid,
  supplier_snapshot jsonb,
  cancelled_by uuid,
  cancelled_at timestamptz,
  unique(id,organization_id),
  unique(organization_id,number),
  foreign key(project_id,organization_id) references public.projects(id,organization_id),
  foreign key(item_id,organization_id) references public.stock_items(id,organization_id)
);
create index purchase_project on public.purchase_orders(project_id,organization_id);
create index purchase_item on public.purchase_orders(item_id,organization_id);
create table public.purchase_quotes(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  order_id uuid not null,
  supplier_id uuid not null,
  unit_price numeric(14,2) not null check(unit_price>0 and unit_price<1000000000000),
  lead_days integer not null check(lead_days between 0 and 730),
  terms_days integer not null check(terms_days between 0 and 365),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique(order_id,supplier_id),
  unique(id,order_id,organization_id),
  foreign key(supplier_id,organization_id) references public.suppliers(id,organization_id),
  foreign key(order_id,organization_id) references public.purchase_orders(id,organization_id) on delete cascade
);
create index quotes_supplier on public.purchase_quotes(supplier_id,organization_id);
alter table public.purchase_orders add foreign key(quote_id,id,organization_id) references public.purchase_quotes(id,order_id,organization_id);
create table public.purchase_receipts(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  order_id uuid not null,
  quantity integer not null check(quantity between 1 and 1000000),
  reference text not null check(char_length(trim(reference)) between 1 and 60),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  foreign key(order_id,organization_id) references public.purchase_orders(id,organization_id) on delete cascade
);
create unique index purchase_delivery_reference on public.purchase_receipts(order_id,lower(trim(reference)));

-- Treasury keeps the canonical payment and void status. The existing insert grant
-- names individual columns and cannot manufacture a linked bill.
alter table public.operating_expenses
  add column purchase_id uuid,
  add column purchase_units integer check(purchase_units>0),
  add column supplier_id uuid,
  add column supplier_reference text check(char_length(trim(supplier_reference)) between 1 and 60),
  add foreign key(purchase_id,organization_id) references public.purchase_orders(id,organization_id),
  add foreign key(supplier_id,organization_id) references public.suppliers(id,organization_id),
  add check(num_nonnulls(purchase_id,purchase_units,supplier_id,supplier_reference) in (0,4));
create index expense_purchase on public.operating_expenses(purchase_id,organization_id);
create unique index expense_supplier_bill on public.operating_expenses(supplier_id,lower(trim(supplier_reference)))
  where supplier_id is not null and not voided;

do $policies$
declare tab text;
begin
  foreach tab in array array['suppliers','purchase_orders','purchase_quotes','purchase_receipts','purchase_limits'] loop
    execute format('alter table public.%I enable row level security',tab);
    execute format('revoke all on public.%I from public,anon,authenticated',tab);
    execute format('grant select on public.%I to authenticated',tab);
    execute format('create policy purchase_read on public.%I for select to authenticated using (private.has_org_permission(organization_id,''purchases.view''))',tab);
  end loop;
end $policies$;
grant insert(id,organization_id,name,contact,email,phone,tax_id,terms_days),
  update(name,contact,email,phone,tax_id,terms_days,active) on public.suppliers to authenticated;
create policy supplier_write on public.suppliers for all to authenticated
  using(private.has_org_permission(organization_id,'purchases.view') and private.has_org_permission(organization_id,'purchases.write'))
  with check(private.has_org_permission(organization_id,'purchases.view') and private.has_org_permission(organization_id,'purchases.write'));
grant insert(organization_id,ars,usd),update(ars,usd) on public.purchase_limits to authenticated;
create policy limits_write on public.purchase_limits for all to authenticated
  using(private.has_org_role(organization_id,array['owner']))
  with check(private.has_org_role(organization_id,array['owner']));
grant insert(id,organization_id,subject,quantity,currency,item_id,project_id,required_on) on public.purchase_orders to authenticated;
create policy request_add on public.purchase_orders for insert to authenticated with check(
  private.has_org_permission(organization_id,'purchases.view') and private.has_org_permission(organization_id,'purchases.write')
  and (project_id is null or private.has_org_permission(organization_id,'projects.view'))
  and (item_id is null or private.module_access(organization_id,'stock')));

-- All steps serialize on the request and reject stale or duplicate confirmations.
create function private.purchase_step(team uuid,target uuid,expected integer,action text,payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  po public.purchase_orders;
  bid public.purchase_quotes;
  vendor public.suppliers;
  amount numeric;
  cap numeric;
  today date;
  qty integer;
  ref text;
  delivery uuid:=gen_random_uuid();
  next_number bigint;
  chosen uuid;
  billed bigint;
  operator_owner boolean:=private.has_org_role(team,array['owner']);
begin
  if not private.has_org_permission(team,'purchases.view') or not coalesce(case action
    when 'quote' then private.has_org_permission(team,'purchases.write')
    when 'approve' then private.has_org_permission(team,'purchases.approve')
    when 'cancel' then private.has_org_permission(team,'purchases.approve')
    when 'receive' then private.has_org_permission(team,'purchases.receive')
    when 'bill' then private.has_org_permission(team,'billing.view') and private.has_org_permission(team,'billing.write')
  end,false) then raise exception 'purchase_permission' using errcode='42501'; end if;

  select * into po from public.purchase_orders where id=target and organization_id=team for update;
  if not found or po.revision is distinct from expected then raise exception 'purchase_changed' using errcode='40001'; end if;
  select (now() at time zone coalesce(timezone,'America/Argentina/Buenos_Aires'))::date into today
    from public.organizations where id=team;

  if action='quote' and po.status='requested' then
    select * into vendor from public.suppliers where organization_id=team and id=(payload->>'supplier_id')::uuid and active for share;
    if not found then raise exception 'supplier_inactive' using errcode='23514'; end if;
    amount:=(payload->>'unit_price')::numeric;
    if amount is null or amount<>round(amount,2) or amount*po.quantity>=1000000000000 then
      raise exception 'invalid_amount' using errcode='23514';
    end if;
    insert into public.purchase_quotes(organization_id,order_id,supplier_id,unit_price,lead_days,terms_days)
    values(team,target,vendor.id,amount,(payload->>'lead_days')::integer,(payload->>'terms_days')::integer);
  elsif action='approve' and po.status='requested' then
    chosen:=(payload->>'quote_id')::uuid;
    select * into bid from public.purchase_quotes where order_id=target and id=chosen and organization_id=team;
    if not found then raise exception 'unknown_bid' using errcode='23514'; end if;
    select * into vendor from public.suppliers where id=bid.supplier_id and organization_id=team and active for share;
    if not found then raise exception 'supplier_inactive' using errcode='23514'; end if;
    select case po.currency when 'ARS' then ars else usd end into cap from public.purchase_limits where organization_id=team for share;
    if not operator_owner and bid.unit_price*po.quantity>cap then raise exception 'purchase_limit' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended('purchase:'||team::text,0));
    select coalesce(max(number),0)+1 into next_number from public.purchase_orders where organization_id=team;
    update public.purchase_orders set status='approved',quote_id=bid.id,number=next_number,
      supplier_snapshot=jsonb_build_object('name',vendor.name,'tax_id',vendor.tax_id,'email',vendor.email,'phone',vendor.phone),
      approved_by=auth.uid(),approved_on=today where id=target;
  elsif action='cancel' and po.status in ('requested','approved') then
    update public.purchase_orders set status='cancelled',cancelled_at=now(),cancelled_by=auth.uid() where id=target;
  elsif action='receive' and po.status in ('approved','partial') then
    qty:=(payload->>'quantity')::integer;
    ref:=trim(payload->>'reference');
    if qty is null or qty not between 1 and po.quantity-po.received or nullif(ref,'') is null then
      raise exception 'invalid_receipt' using errcode='23514';
    end if;
    if po.item_id is not null then
      if not private.module_access(team,'stock',true) then raise exception 'stock_permission' using errcode='42501'; end if;
      insert into public.stock_movements(id,organization_id,item_id,kind,units)
        values(delivery,team,po.item_id,'in',qty);
    end if;
    insert into public.purchase_receipts(id,organization_id,order_id,quantity,reference)
      values(delivery,team,target,qty,ref);
    update public.purchase_orders set received=received+qty,
      status=case when po.received+qty=po.quantity then 'received' else 'partial' end where id=target;
  elsif action='bill' and po.status in ('partial','received') then
    if po.project_id is not null and not private.has_org_permission(team,'projects.view') then
      raise exception 'project_permission' using errcode='42501';
    end if;
    qty:=(payload->>'quantity')::integer;
    ref:=trim(payload->>'reference');
    select coalesce(sum(purchase_units),0) into billed from public.operating_expenses where purchase_id=target and not voided;
    if qty is null or qty not between 1 and po.received-billed or nullif(ref,'') is null or nullif(payload->>'due_on','') is null then
      raise exception 'invalid_bill' using errcode='23514';
    end if;
    select * into strict bid from public.purchase_quotes where id=po.quote_id;
    insert into public.operating_expenses(organization_id,project_id,purchase_id,purchase_units,supplier_id,supplier_reference,
      supplier,description,amount,currency,due_on)
    values(team,po.project_id,target,qty,bid.supplier_id,ref,po.supplier_snapshot->>'name',
      concat('OC-',po.number,' · ',ref,' · ',po.subject),qty*bid.unit_price,po.currency,(payload->>'due_on')::date);
  else
    raise exception 'purchase_state' using errcode='23514';
  end if;
  update public.purchase_orders set revision=revision+1 where id=target;
end $$;
create function public.purchase_step(team uuid,target uuid,expected integer,action text,payload jsonb)
returns void language sql security invoker set search_path='' as $$
  select private.purchase_step(team,target,expected,action,payload)
$$;
revoke all on function private.purchase_step(uuid,uuid,integer,text,jsonb),public.purchase_step(uuid,uuid,integer,text,jsonb) from public,anon;
grant execute on function private.purchase_step(uuid,uuid,integer,text,jsonb),public.purchase_step(uuid,uuid,integer,text,jsonb) to authenticated;

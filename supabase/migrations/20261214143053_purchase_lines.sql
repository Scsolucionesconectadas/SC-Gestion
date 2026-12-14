-- The line sequence is immutable. Quote prices, deliveries and invoices use the same sequence.
insert into public.permission_catalog(code,module,label,position)
values ('purchases.return','Compras','Devolver mercadería al proveedor',254);

create table public.purchase_lines(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  order_id uuid not null,
  seq integer not null check(seq between 1 and 40),
  subject text not null check(length(trim(subject)) between 2 and 120),
  item_id uuid,
  quantity integer not null check(quantity between 1 and 1000000),
  received integer not null default 0 check(received between 0 and quantity),
  unique(order_id,seq),
  unique(order_id,item_id),
  foreign key(order_id,organization_id) references public.purchase_orders(id,organization_id) on delete cascade,
  foreign key(item_id,organization_id) references public.stock_items(id,organization_id)
);
create index purchase_lines_by_item on public.purchase_lines(item_id,organization_id);
create index purchase_lines_by_company on public.purchase_lines(organization_id,id);
alter table public.purchase_lines enable row level security;
revoke all on public.purchase_lines from public,anon,authenticated;
grant select on public.purchase_lines to authenticated;
create policy purchase_lines_read on public.purchase_lines for select to authenticated
  using(private.has_org_permission(organization_id,'purchases.view'));

alter table public.purchase_quotes add column unit_prices numeric(14,2)[];
alter table public.purchase_receipts add column quantities integer[],
  add column is_return boolean not null default false,
  add column reason text check(length(trim(reason)) between 3 and 200),
  add unique(id,organization_id);
alter table public.operating_expenses add column purchase_quantities integer[];
alter table public.stock_movements add column purchase_receipt_id uuid,
  add foreign key(purchase_receipt_id,organization_id) references public.purchase_receipts(id,organization_id);
create index stock_by_receipt on public.stock_movements(purchase_receipt_id,organization_id)
  where purchase_receipt_id is not null;

insert into public.purchase_lines(organization_id,order_id,seq,subject,item_id,quantity,received)
select organization_id,id,1,subject,item_id,quantity,received from public.purchase_orders;

create or replace function private.purchase_step(team uuid,target uuid,expected integer,action text,payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  po public.purchase_orders;
  bid public.purchase_quotes;
  vendor public.suppliers;
  ln public.purchase_lines;
  n integer;
  idx integer;
  spec jsonb;
  amounts numeric[];
  counts integer[];
  billed integer;
  qty integer;
  value_total numeric:=0;
  cap numeric;
  today date;
  ref text:=trim(payload->>'reference');
  memo text:=trim(payload->>'reason');
  delivery uuid:=gen_random_uuid();
  next_number bigint;
  returning_goods boolean:=action='return';
  operator_owner boolean:=private.has_org_role(team,array['owner']);
begin
  if auth.uid() is null or private.has_org_permission(team,'purchases.view') is not true or not coalesce(case action
    when 'request' then private.has_org_permission(team,'purchases.write')
    when 'quote' then private.has_org_permission(team,'purchases.write')
    when 'approve' then private.has_org_permission(team,'purchases.approve')
    when 'cancel' then private.has_org_permission(team,'purchases.approve')
    when 'receive' then private.has_org_permission(team,'purchases.receive')
    when 'return' then private.has_org_permission(team,'purchases.receive') and private.has_org_permission(team,'purchases.return')
    when 'bill' then private.has_org_permission(team,'billing.view') and private.has_org_permission(team,'billing.write')
  end,false) then raise exception 'purchase_permission' using errcode='42501'; end if;
  if jsonb_typeof(payload) is distinct from 'object' then raise exception 'bad_payload' using errcode='23514'; end if;

  if action='request' then
    if jsonb_typeof(payload->'lines') is distinct from 'array' or jsonb_array_length(payload->'lines') not between 1 and 40 then
      raise exception 'invalid_lines' using errcode='23514';
    end if;
    if (payload->>'project_id' is not null and private.has_org_permission(team,'projects.view') is not true) or
      (exists(select 1 from jsonb_array_elements(payload->'lines') v where v->>'item_id' is not null)
       and private.module_access(team,'stock') is not true) then raise exception 'purchase_permission' using errcode='42501'; end if;
    select sum((v->>'quantity')::int) into qty from jsonb_array_elements(payload->'lines') v;
    spec:=payload->'lines'->0;
    insert into public.purchase_orders(id,organization_id,subject,quantity,item_id,currency,project_id,required_on)
    values(target,team,trim(spec->>'subject'),qty,case when jsonb_array_length(payload->'lines')=1 then (spec->>'item_id')::uuid end,
      payload->>'currency',(payload->>'project_id')::uuid,(payload->>'required_on')::date);
    insert into public.purchase_lines(organization_id,order_id,seq,subject,item_id,quantity)
    select team,target,k,trim(v->>'subject'),(v->>'item_id')::uuid,(v->>'quantity')::integer
      from jsonb_array_elements(payload->'lines') with ordinality as x(v,k);
    return;
  end if;

  select * into po from public.purchase_orders where id=target and organization_id=team for update;
  if not found or po.revision is distinct from expected then raise exception 'purchase_changed' using errcode='40001'; end if;

  -- Initial headers from older clients keep the original single-line contract.
  select count(*) into n from public.purchase_lines where order_id=target;
  if n=0 then
    insert into public.purchase_lines(organization_id,order_id,seq,subject,item_id,quantity,received)
      values(team,target,1,po.subject,po.item_id,po.quantity,po.received);
    n:=1;
  end if;

  if action='quote' and po.status='requested' then
    select * into vendor from public.suppliers where organization_id=team and id=(payload->>'supplier_id')::uuid and active for share;
    if not found then raise exception 'supplier_inactive' using errcode='23514'; end if;
    if payload ? 'unit_prices' then
      amounts:=array(select v::numeric from jsonb_array_elements_text(payload->'unit_prices') with ordinality a(v,k) order by k);
    else amounts:=array[(payload->>'unit_price')::numeric]; end if;
    if cardinality(amounts)<>n or exists(select from unnest(amounts) p where p is null or p<=0 or p>=1000000000000 or p<>round(p,2)) then
      raise exception 'invalid_amount' using errcode='23514';
    end if;
    select sum(amounts[l.seq]*l.quantity) into value_total from public.purchase_lines l where l.order_id=target;
    if value_total>=1000000000000 then raise exception 'invalid_amount' using errcode='23514'; end if;
    insert into public.purchase_quotes(organization_id,order_id,supplier_id,unit_price,unit_prices,lead_days,terms_days)
    values(team,target,vendor.id,amounts[1],amounts,(payload->>'lead_days')::integer,(payload->>'terms_days')::integer);
  elsif action='approve' and po.status='requested' then
    select * into bid from public.purchase_quotes where order_id=target and id=(payload->>'quote_id')::uuid and organization_id=team;
    if not found then raise exception 'unknown_bid' using errcode='23514'; end if;
    select * into vendor from public.suppliers where id=bid.supplier_id and organization_id=team and active for share;
    if not found then raise exception 'supplier_inactive' using errcode='23514'; end if;
    select case po.currency when 'ARS' then ars else usd end into cap from public.purchase_limits where organization_id=team for share;
    select sum(coalesce(bid.unit_prices[l.seq],bid.unit_price)*l.quantity) into value_total from public.purchase_lines l where l.order_id=target;
    if not operator_owner and value_total>cap then raise exception 'purchase_limit' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended('purchase:'||team::text,0));
    select coalesce(max(number),0)+1 into next_number from public.purchase_orders where organization_id=team;
    select (now() at time zone coalesce(timezone,'America/Argentina/Buenos_Aires'))::date into today
      from public.organizations where id=team;
    update public.purchase_orders set status='approved',quote_id=bid.id,number=next_number,
      supplier_snapshot=jsonb_build_object('name',vendor.name,'tax_id',vendor.tax_id,'email',vendor.email,'phone',vendor.phone),
      approved_by=auth.uid(),approved_on=today where id=target;
  elsif action='cancel' and po.status in ('requested','approved') then
    update public.purchase_orders set status='cancelled',cancelled_at=now(),cancelled_by=auth.uid() where id=target;
  elsif (action='receive' and po.status in ('approved','partial'))
     or (action in ('bill','return') and po.status in ('partial','received')) then
    if payload ? 'quantities' then
      counts:=array(select v::integer from jsonb_array_elements_text(payload->'quantities') with ordinality a(v,k) order by k);
    else counts:=array[(payload->>'quantity')::int]; end if;
    if nullif(ref,'') is null or cardinality(counts)<>n or exists(select from unnest(counts) q where q is null or q not between 0 and 1000000) then
      raise exception 'invalid_quantity' using errcode='23514';
    end if;
    select sum(q) into qty from unnest(counts) q;
    if qty<1 then raise exception 'invalid_quantity' using errcode='23514'; end if;
    if action='bill' then
      if po.project_id is not null and private.has_org_permission(team,'projects.view') is not true then
        raise exception 'project_permission' using errcode='42501';
      end if;
      if nullif(payload->>'due_on','') is null then raise exception 'invalid_bill' using errcode='23514'; end if;
      select * into strict bid from public.purchase_quotes where id=po.quote_id;
      if payload ? 'unit_prices' then
        amounts:=array(select v::numeric from jsonb_array_elements_text(payload->'unit_prices') with ordinality a(v,k) order by k);
      elsif n=1 then amounts:=array[coalesce((payload->>'unit_price')::numeric,bid.unit_price)];
      end if;
      if cardinality(amounts) is distinct from n then raise exception 'price_mismatch' using errcode='23514'; end if;
    else
      if returning_goods and coalesce(length(memo),0)<3 then raise exception 'return_reason' using errcode='23514'; end if;
      insert into public.purchase_receipts(id,organization_id,order_id,quantity,quantities,reference,is_return,reason)
      values(delivery,team,target,qty,counts,ref,returning_goods,case when returning_goods then memo end);
    end if;

    -- Serialize on the PO and post stock in a deterministic order across purchase orders.
    for ln in select * from public.purchase_lines where order_id=target order by item_id,seq loop
      idx:=ln.seq;
      if counts[idx]=0 then continue; end if;
      if action='receive' then
        if counts[idx]>ln.quantity-ln.received then raise exception 'invalid_receipt' using errcode='23514'; end if;
      else
        select coalesce(sum(coalesce(e.purchase_quantities[idx],e.purchase_units)),0) into billed
          from public.operating_expenses e where e.purchase_id=target and not e.voided;
        if counts[idx]>ln.received-billed then raise exception 'unmatched_units' using errcode='23514'; end if;
      end if;
      if action='bill' then
        if amounts[idx] is distinct from coalesce(bid.unit_prices[idx],bid.unit_price) then
          raise exception 'price_mismatch' using errcode='23514';
        end if;
        value_total:=value_total+amounts[idx]*counts[idx];
      else
        if returning_goods and ln.item_id is null then raise exception 'service_return' using errcode='23514'; end if;
        if ln.item_id is not null then
          if private.module_access(team,'stock',true) is not true then raise exception 'stock_permission' using errcode='42501'; end if;
          insert into public.stock_movements(organization_id,item_id,kind,units,purchase_receipt_id,reason)
            values(team,ln.item_id,case when returning_goods then 'out' else 'in' end,counts[idx],delivery,
              concat(case when returning_goods then 'Devolución' else 'Recepción' end,' OC-',po.number,' · ',ref));
        end if;
        update public.purchase_lines set received=received+case when returning_goods then -counts[idx] else counts[idx] end where id=ln.id;
      end if;
    end loop;

    if action='bill' then
      insert into public.operating_expenses(organization_id,project_id,purchase_id,purchase_units,purchase_quantities,supplier_id,supplier_reference,
        supplier,description,amount,currency,due_on)
      values(team,po.project_id,target,qty,counts,bid.supplier_id,ref,po.supplier_snapshot->>'name',
        concat('OC-',po.number,' · ',ref,' · ',po.subject),value_total,po.currency,(payload->>'due_on')::date);
    else
      qty:=po.received+case when returning_goods then -qty else qty end;
      update public.purchase_orders set received=qty,status=case when qty=po.quantity then 'received' else 'partial' end where id=target;
    end if;
  else raise exception 'purchase_state' using errcode='23514';
  end if;
  update public.purchase_orders set revision=revision+1 where id=target;
end $$;

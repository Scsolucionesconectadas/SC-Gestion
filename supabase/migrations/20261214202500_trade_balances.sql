-- Preserve legacy full refunds. A returned quantity is part of the ticket snapshot,
-- so the original seller sees the balance even when a manager issued a return.
alter table public.pos_tickets drop constraint pos_tickets_refund_of_key,
  add column returned jsonb not null default '{}'::jsonb;
create index ticket_returns on public.pos_tickets(refund_of,organization_id) where refund_of is not null;
create or replace function private.pos_step(team uuid,action text,shift_id uuid,event_id uuid,expected int,payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); cur text; s public.pos_sessions; original public.pos_tickets;
  entry jsonb; snapshot jsonb:='[]'; product public.stock_items; rate bigint; qty int;
  amt bigint:=0; bank bigint; credit bigint; bills bigint; counted_amount bigint;
  percent_off int:=coalesce((payload->>'discount')::int,0); sign int:=1;
  remaining int; requested int; back jsonb; idx integer:=0; complete boolean:=true;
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
    if (payload ? 'quantities' and (jsonb_typeof(payload->'quantities')<>'array'
        or jsonb_array_length(payload->'quantities')<>jsonb_array_length(original.lines)))
       or (original.returned<>'{}' and not payload ? 'quantities') then
      raise exception 'invalid_return' using errcode='23514';
    end if;
    back:=original.returned;
    if payload ? 'prior' and payload->'prior' is distinct from back then
      raise exception 'shift_changed' using errcode='40001'; end if;
    for entry in select value from jsonb_array_elements(original.lines) loop
      remaining:=(entry->>'units')::int-coalesce((back->>(entry->>'item_id'))::int,0);
      requested:=case when payload ? 'quantities' then (payload->'quantities'->>idx)::int else remaining end;
      idx:=idx+1;
      if requested is null or requested<0 or requested>remaining then
        raise exception 'invalid_return' using errcode='23514'; end if;
      complete:=complete and requested=remaining;
      if requested>0 then
        snapshot:=snapshot||jsonb_build_array(entry||jsonb_build_object('units',requested));
        amt:=amt+requested*(entry->>'price')::bigint;
        back:=back||jsonb_build_object(entry->>'item_id',(entry->>'units')::int-remaining+requested);
      end if;
    end loop;
    if amt=0 then raise exception 'invalid_return' using errcode='23514'; end if;
    percent_off:=original.discount; sign:=-1;
    -- Allocate only against the remaining original tender. Integer cents throughout.
    credit:=least(amt,original.card-coalesce((back->>'card')::bigint,0));
    bank:=least(amt-credit,original.transfer-coalesce((back->>'transfer')::bigint,0));
    bills:=amt-credit-bank;
    if bills>original.cash-coalesce((back->>'cash')::bigint,0) or bills>s.opening+s.cash then
      raise exception 'cash_short' using errcode='23514'; end if;
    back:=back||jsonb_build_object('card',credit+coalesce((back->>'card')::bigint,0),
      'transfer',bank+coalesce((back->>'transfer')::bigint,0),'cash',bills+coalesce((back->>'cash')::bigint,0));
    update public.pos_tickets set returned=back,refunded_at=case when complete then now() end where id=original.id;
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

-- Credits are internal records. Keep gross invoice amounts and historical payments unchanged.
create or replace trigger operating_expense_status before insert or update of paid_on,voided on public.operating_expenses
  for each row execute function private.stamp_expense();
alter table public.operating_expenses
  add column credited_amount numeric(14,2) not null default 0 check(credited_amount between 0 and amount),
  add column credit_notes jsonb not null default '[]';
create function private.protect_credit() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if old.credited_amount>0 and (new.voided or
    (old.paid_on is null and new.paid_on is not null and old.amount=old.credited_amount)) then
    raise exception 'credited_bill' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.protect_credit() from public,anon,authenticated;
create trigger check_credited_bill before update of paid_on,voided on public.operating_expenses
  for each row execute function private.protect_credit();

create function private.credit_purchase(team uuid,target uuid,expected int,payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  po public.purchase_orders; bill public.operating_expenses; bid public.purchase_quotes;
  counts integer[]; available integer[]; total numeric:=0; i integer;
  ref text:=trim(payload->>'reference');
begin
  if auth.uid() is null or private.has_org_permission(team,'purchases.view') is not true
    or private.has_org_permission(team,'purchases.receive') is not true
    or private.has_org_permission(team,'purchases.return') is not true
    or private.has_org_permission(team,'billing.view') is not true
    or private.has_org_permission(team,'billing.write') is not true
    or private.module_access(team,'stock',true) is not true then
    raise exception 'not_allowed' using errcode='42501';
  end if;
  select * into po from public.purchase_orders where id=target and organization_id=team for update;
  if not found or expected is distinct from po.revision then raise exception 'stale' using errcode='40001'; end if;
  select * into bill from public.operating_expenses where id=(payload->>'expense_id')::uuid
    and organization_id=team and purchase_id=target and not voided for update;
  if not found or bill.paid_on is distinct from (payload->>'paid_on')::date then
    raise exception 'stale' using errcode='40001'; end if;
  select * into strict bid from public.purchase_quotes where id=po.quote_id and order_id=target
    and organization_id=team and supplier_id=bill.supplier_id;
  perform 1 from public.suppliers where id=bid.supplier_id and organization_id=team for update;
  if exists(select 1 from public.operating_expenses e cross join lateral jsonb_array_elements(e.credit_notes) note
      where e.supplier_id=bid.supplier_id and e.organization_id=team and lower(note->>'reference')=lower(ref)) then
    raise exception 'duplicate_reference' using errcode='23505'; end if;
  if jsonb_typeof(payload->'quantities') is distinct from 'array' then raise exception 'invalid_quantity' using errcode='23514'; end if;
  counts:=array(select value::int from jsonb_array_elements_text(payload->'quantities'));
  available:=coalesce(bill.purchase_quantities,array[bill.purchase_units]);
  if cardinality(counts)<>cardinality(available) then raise exception 'unmatched_units' using errcode='23514'; end if;
  for i in 1..cardinality(counts) loop
    if counts[i] is null or counts[i]<0 or counts[i]>available[i] then
      raise exception 'unmatched_units' using errcode='23514'; end if;
    available[i]:=available[i]-counts[i];
    total:=total+counts[i]*coalesce(bid.unit_prices[i],bid.unit_price);
  end loop;
  if total<=0 then raise exception 'invalid_quantity' using errcode='23514'; end if;
  -- Release precisely the credited units before invoking the same locked stock-return path.
  -- A rejected return rolls back the whole transaction including this change.
  update public.operating_expenses set purchase_quantities=available,credited_amount=credited_amount+total,
    credit_notes=credit_notes||jsonb_build_array(jsonb_build_object('reference',ref,'quantities',counts,
      'amount',total,'reason',trim(payload->>'reason'),'created_at',now(),'created_by',auth.uid(),'after_payment',paid_on is not null))
    where id=bill.id;
  perform private.purchase_step(team,target,expected,'return',payload);
end $$;
create function public.credit_purchase(team uuid,target uuid,expected int,payload jsonb)
returns void language sql security invoker set search_path='' as $$select private.credit_purchase(team,target,expected,payload)$$;
revoke all on function private.credit_purchase(uuid,uuid,int,jsonb),public.credit_purchase(uuid,uuid,int,jsonb) from public,anon;
grant execute on function private.credit_purchase(uuid,uuid,int,jsonb),public.credit_purchase(uuid,uuid,int,jsonb) to authenticated;

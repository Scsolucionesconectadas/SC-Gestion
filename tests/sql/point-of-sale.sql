-- Disposable PostgreSQL / Supabase only. Fixtures and operations roll back.
begin;
create function pg_temp.check_true(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed %',label; end if; end $$;
create function pg_temp.denied(command text, expected text) returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected %', expected;
exception when others then if sqlstate<>expected then raise; end if;
end $$;
insert into auth.users(id,email) values
  (md5('owner1')::uuid,'pilot1@example.invalid'),(md5('owner2')::uuid,'pilot2@example.invalid'),
  (md5('reader')::uuid,'reader@example.invalid');
insert into public.organizations(id,name,slug) values
  (md5('a')::uuid,'Empresa A','pilot-a'),(md5('b')::uuid,'Empresa B','pilot-b');
insert into public.memberships(organization_id,user_id,role,permission_overrides) values
  (md5('a')::uuid,md5('owner1')::uuid,'owner','{}'),(md5('b')::uuid,md5('owner2')::uuid,'owner','{}'),
  (md5('a')::uuid,md5('reader')::uuid,'viewer','{"stock.view":true,"sales.view":true,"sales.write":true,"pos.use":true}');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set sectors='{wine}',modules='{stock,sales}';
insert into public.stock_items(id,organization_id,sku,name,expires_on)
select md5(x)::uuid,md5('a')::uuid,x,x,case when x='expired' then (now() at time zone 'America/Argentina/Buenos_Aires')::date-1 end from unnest(array['a1','b1','expired']) x;
insert into public.stock_movements(organization_id,item_id,kind,units)
select organization_id,id,'in',3 from public.stock_items;
select public.pos_step(organization_id,'price',null,gen_random_uuid(),null,
  jsonb_build_object('item_id',id,'currency','ARS','price',case when sku='a1' then 105 else 200 end))
from public.stock_items;
create function pg_temp.step(op text,ver int,payload jsonb) returns void language sql as $$
  select public.pos_step(md5('a')::uuid,op,md5('shift')::uuid,md5(op)::uuid,ver,payload)
$$;
create function pg_temp.line(code text,qty int,cost int) returns jsonb language sql as $$
  select jsonb_build_object('item_id',md5(code)::uuid,'units',qty,'price',cost)
$$;
create function pg_temp.sell(second jsonb,payment int,rev int) returns void language sql as $$
  select pg_temp.step('sale',rev,jsonb_build_object('cash',payment,'card',100,'transfer',70,'discount',10,
    'lines',jsonb_build_array(pg_temp.line('a1',2,105),second)))
$$;
select public.pos_step(md5('a')::uuid,'open',null,md5('shift')::uuid,null,'{"register":"Caja 1","opening":500,"currency":"ARS"}');
select pg_temp.denied($q$select pg_temp.step('open',0,'{"register":"Otra","opening":0,"currency":"ARS"}')$q$,'23505');
select pg_temp.denied($q$insert into public.pos_tickets(id) values(gen_random_uuid())$q$,'42501');
select pg_temp.denied($q$update public.pos_sessions set cash=999999$q$,'42501');
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('a1',1,105),115,0)$q$,'23514');
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('b1',4,200),740,0)$q$,'23514');
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('b1',1,100),110,0)$q$,'40001');
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('expired',1,200),200,0)$q$,'23514');
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('b1',1,200),201,0)$q$,'23514');
select pg_temp.check_true((select sum(units)=9 from public.stock_items) and not exists(select from public.pos_tickets),'atomic rejection');
select pg_temp.sell(pg_temp.line('b1',1,200),200,0);
select pg_temp.denied($q$select pg_temp.sell(pg_temp.line('b1',1,200),200,0)$q$,'40001');
select pg_temp.check_true((select cash=200 and card=100 and transfer=70 and revision=1 from public.pos_sessions),'mixed tender');
select pg_temp.check_true((select total=370 and jsonb_array_length(lines)=2 from public.pos_tickets),'discount with cents');
select pg_temp.check_true((select sum(units)=6 from public.stock_items),'stock');
insert into public.record_notes(id,organization_id,shift_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('shift')::uuid,'Arqueo');
insert into public.record_notes(id,organization_id,receipt_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('sale')::uuid,'Ticket');
select pg_temp.check_true((select count(*)=2 from record_notes),'receipts and sessions');
savepoint partial_refund;
create function pg_temp.take_back(ver int, a int,b int) returns void language sql as $$
  select public.pos_step(md5('a')::uuid,'refund',md5('shift')::uuid,gen_random_uuid(),ver,
    jsonb_build_object('ticket',md5('sale')::uuid,'note','Parcial','quantities',(
      select jsonb_agg(case when l->>'sku'='a1' then a else b end order by n)
      from public.pos_tickets, jsonb_array_elements(lines) with ordinality s(l,n) where id=md5('sale')::uuid)))
$$;
select pg_temp.take_back(1,1,0);
select pg_temp.check_true((select revision=2 and card=5 and transfer=70 and cash=200 from public.pos_sessions),'refund at discounted price');
select pg_temp.denied('select pg_temp.take_back(2,2,0)','23514');
select pg_temp.denied('select pg_temp.take_back(1,1,0)','40001');
select pg_temp.take_back(2,0,1);
select pg_temp.check_true((select cash=95 and card=0 and transfer=0 from public.pos_sessions),'mixed refund');
select pg_temp.take_back(3,1,0);
select pg_temp.check_true((select cash=0 and card=0 and transfer=0 from public.pos_sessions)
  and (select sum(units)=9 from public.stock_items) and (select refunded_at is not null from public.pos_tickets where refund_of is null),'balanced');
select pg_temp.denied('select pg_temp.take_back(4,1,0)','23514');
rollback to partial_refund;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.pos_sessions) and not exists(select from public.pos_tickets),'private shifts');
select pg_temp.check_true(not exists(select from record_notes),'private evidence for other cashier');
select pg_temp.denied($q$select pg_temp.step('price',0,'{}')$q$,'42501');
select pg_temp.denied($q$select pg_temp.step('close',1,'{"counted":700}')$q$,'40001');
select pg_temp.denied($q$select pg_temp.step('open',0,'{"register":"caja 1","currency":"ARS","opening":0}')$q$,'23505');
select pg_temp.step('open',0,'{"register":"Caja 2","currency":"ARS","opening":0}');
select pg_temp.denied($q$select public.pos_step(md5('a')::uuid,'sale',md5('open')::uuid,gen_random_uuid(),0,'{"discount":20}')$q$,'42501');
select pg_temp.denied($q$select public.pos_step(md5('a')::uuid,'refund',md5('open')::uuid,gen_random_uuid(),0,'{}')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select pg_temp.step('close',1,'{"counted":690}')$q$,'23514');
select pg_temp.step('refund',1,jsonb_build_object('ticket',md5('sale')::uuid,'note','Producto devuelto'));
select pg_temp.denied($q$select pg_temp.step('refund',2,jsonb_build_object('ticket',md5('sale')::uuid,'note','Ya devuelto'))$q$,'23514');
select pg_temp.check_true((select sum(units)=9 from public.stock_items),'one refund');
select pg_temp.check_true((select refunded_at is not null from public.pos_tickets where id=md5('sale')::uuid),'final state');
select pg_temp.step('close',2,'{"counted":490,"note":"Faltante de caja"}');
select pg_temp.check_true((select counted-opening-cash=-10 and card=0 and transfer=0 and closed_at is not null from public.pos_sessions where register='Caja 1'),'close');
select pg_temp.denied($q$select pg_temp.step('close',3,'{"counted":500}')$q$,'40001');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.pos_tickets) and not exists(select from public.pos_catalog),'tenant isolation');
select pg_temp.denied($q$select pg_temp.step('open',0,'{}')$q$,'42501');
set local role anon;
select pg_temp.denied($q$select pg_temp.step('open',0,'{}')$q$,'42501');
rollback;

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
  (md5('a')::uuid,md5('reader')::uuid,'viewer','{"stock.view":true,"sales.view":false,"organization.manage":true}');
update public.memberships set permission_overrides='{"purchases.view":true,"purchases.approve":true}'
where user_id=md5('reader')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set sectors='{wine}',modules='{stock}';
insert into public.stock_items(id,organization_id,sku,name) values(md5('lot')::uuid,md5('a')::uuid,'W-01','Malbec');
insert into public.suppliers(id,organization_id,name) values(md5('v')::uuid,md5('a')::uuid,'Bodega');
insert into public.purchase_orders(id,organization_id,subject,quantity,currency,item_id,required_on)
values(md5('po')::uuid,md5('a')::uuid,'Reposición',10,'ARS',md5('lot')::uuid,current_date);
create function pg_temp.step(rev int,action text,details jsonb) returns void language sql as $$
 select public.purchase_step(md5('a')::uuid,md5('po')::uuid,rev,action,details)
$$;
select pg_temp.step(1,'quote',jsonb_build_object('supplier_id',md5('v')::uuid,'unit_price',10.55,'terms_days',30,'lead_days',3));
select set_config('sc.quote',(select id::text from public.purchase_quotes),true);
select pg_temp.denied($q$select pg_temp.step(2,'receive','{"quantity":1,"reference":"R1"}')$q$,'23514');
select pg_temp.denied($q$update public.purchase_orders set status='received'$q$,'42501');
select pg_temp.denied($q$insert into public.operating_expenses(purchase_id) values(md5('po')::uuid)$q$,'42501');
insert into public.purchase_limits(organization_id,ars) values(md5('a')::uuid,100);
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.purchase_quotes) and not exists(select from public.suppliers),'tenant visibility');
select pg_temp.denied($q$select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')))$q$,'42501');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')))$q$,'42501');
select pg_temp.denied($q$select pg_temp.step(2,'receive','{}')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')));
select pg_temp.check_true((select number=1 and status='approved' from public.purchase_orders),'approved');
select pg_temp.denied($q$select pg_temp.step(3,'bill','{"quantity":1,"reference":"F1","due_on":"2027-01-01"}')$q$,'23514');
select pg_temp.step(3,'receive','{"quantity":4,"reference":"R1"}');
select pg_temp.denied($q$select pg_temp.step(3,'receive','{"quantity":1,"reference":"R2"}')$q$,'40001');
select pg_temp.denied($q$select pg_temp.step(4,'receive','{"quantity":2,"reference":"r1"}')$q$,'23505');
select pg_temp.denied($q$select pg_temp.step(4,'receive','{"quantity":7,"reference":"R2"}')$q$,'23514');
select pg_temp.denied($q$select pg_temp.step(4,'cancel','{}')$q$,'23514');
select pg_temp.check_true((select units=4 from public.stock_items),'one receipt');
select pg_temp.denied($q$select pg_temp.step(4,'bill','{"quantity":5,"reference":"F1","due_on":"2027-01-01"}')$q$,'23514');
select pg_temp.step(4,'bill','{"quantity":3,"reference":"F1","due_on":"2027-01-01"}');
select pg_temp.check_true((select amount=31.65 from public.operating_expenses),'amount computed');
select pg_temp.denied($q$select pg_temp.step(5,'bill','{"quantity":1,"reference":"F1","due_on":"2027-01-01"}')$q$,'23505');
update public.operating_expenses set voided=true;
select pg_temp.step(5,'bill','{"quantity":4,"reference":"F1","due_on":"2027-01-01"}');
select pg_temp.step(6,'receive','{"quantity":6,"reference":"R2"}');
select pg_temp.denied($q$select pg_temp.step(7,'receive','{"quantity":1,"reference":"R3"}')$q$,'23514');
select pg_temp.step(7,'bill','{"quantity":6,"reference":"F2","due_on":"2027-01-01"}');
select pg_temp.denied($q$select pg_temp.step(8,'bill','{"quantity":1,"reference":"F3","due_on":"2027-01-01"}')$q$,'23514');
update public.operating_expenses set paid_on=current_date-1 where not voided;
select pg_temp.check_true((select sum(amount)=105.50 from public.operating_expenses where paid_on is not null),'settlement');
select pg_temp.check_true((select units=10 from public.stock_items),'complete');
select pg_temp.check_true((select count(*)=2 from public.stock_movements),'no extra stock');
set local role anon;
select pg_temp.denied('select * from public.purchase_orders','42501');
select pg_temp.denied($q$select pg_temp.step(8,'bill','{}')$q$,'42501');
rollback;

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
insert into public.stock_items(id,organization_id,sku,name) values(md5('other')::uuid,md5('a')::uuid,'W-02','Torrontés');
create function pg_temp.step(rev int,op text,body jsonb) returns void language sql as $$
 select public.purchase_step(md5('a')::uuid,md5('po')::uuid,rev,op,body)
$$;
select pg_temp.step(0,'request',jsonb_build_object('currency','ARS','required_on',current_date,'lines',jsonb_build_array(
  jsonb_build_object('subject','Malbec','item_id',md5('lot')::uuid,'quantity',10),
  jsonb_build_object('subject','Torrontés','item_id',md5('other')::uuid,'quantity',4),
  jsonb_build_object('subject','Flete','quantity',1))));
select pg_temp.check_true((select quantity=15 from public.purchase_orders) and (select count(*)=3 from public.purchase_lines),'three lines');
select pg_temp.denied($q$update public.purchase_lines set received=quantity$q$,'42501');
select pg_temp.denied($q$select pg_temp.step(1,'quote',jsonb_build_object('supplier_id',md5('v')::uuid,'unit_price',1))$q$,'23514');
select pg_temp.step(1,'quote',jsonb_build_object('supplier_id',md5('v')::uuid,'unit_prices',array[1.25,200,5],'terms_days',14,'lead_days',2));
select set_config('sc.quote',(select id::text from public.purchase_quotes),true);
insert into public.purchase_limits(organization_id,ars) values(md5('a')::uuid,100);
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')))$q$,'42501');
select pg_temp.denied($q$select pg_temp.step(2,'return','{}')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.purchase_lines),'tenant isolation');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')));
select pg_temp.denied($q$select pg_temp.step(3,'receive','{"reference":"R01","quantities":[2,5,0]}')$q$,'23514');
select pg_temp.denied($q$select pg_temp.step(3,'receive','{"reference":"R01","quantity":3}')$q$,'23514');
select pg_temp.check_true(not exists(select from public.stock_movements) and not exists(select from public.purchase_receipts),'all or nothing');
select pg_temp.step(3,'receive','{"reference":"R01","quantities":[4,3,1]}');
select pg_temp.denied($q$select pg_temp.step(3,'receive','{"reference":"R02","quantities":[1,0,0]}')$q$,'40001');
select pg_temp.denied($q$select pg_temp.step(4,'receive','{"reference":"r01","quantities":[1,0,0]}')$q$,'23505');
select pg_temp.denied($q$select pg_temp.step(4,'bill','{"reference":"F01","quantities":[5,0,0],"unit_prices":[1.25,200,5],"due_on":"2027-01-01"}')$q$,'23514');
select pg_temp.denied($q$select pg_temp.step(4,'bill','{"reference":"F01","quantities":[1,1,0],"unit_prices":[2.25,199,5],"due_on":"2027-01-01"}')$q$,'23514');
select pg_temp.check_true(not exists(select from public.operating_expenses),'offsetting price mismatches blocked');
select pg_temp.step(4,'bill','{"reference":"F01","quantities":[2,1,0],"unit_prices":[1.25,200,5],"due_on":"2027-01-01"}');
select pg_temp.check_true((select amount=202.50 from public.operating_expenses),'one payable');
select pg_temp.denied($q$select pg_temp.step(5,'return','{"reference":"D01","quantities":[3,0,0],"reason":"Rotura"}')$q$,'23514');
select pg_temp.denied($q$select pg_temp.step(5,'return','{"reference":"D01","quantities":[0,0,1],"reason":"Servicio"}')$q$,'23514');
select pg_temp.step(5,'return','{"reference":"D01","quantities":[2,1,0],"reason":"Botellas dañadas"}');
select pg_temp.check_true((select sum(units)=4 from public.stock_items) and (select count(*)=4 from public.stock_movements where purchase_receipt_id is not null),'stock reconciled');
select pg_temp.check_true((select received=5 and status='partial' from public.purchase_orders),'net received');
select pg_temp.step(6,'receive','{"reference":"R02","quantities":[8,2,0]}');
select pg_temp.denied($q$select pg_temp.step(7,'bill','{"reference":"F01","quantities":[8,3,1],"unit_prices":[1.25,200,5],"due_on":"2027-01-01"}')$q$,'23505');
select pg_temp.step(7,'bill','{"reference":"F02","quantities":[8,3,1],"unit_prices":[1.25,200,5],"due_on":"2027-01-01"}');
select pg_temp.check_true((select sum(amount)=817.50 from public.operating_expenses) and
 (select sum(units)=14 from public.stock_items) and (select status='received' from public.purchase_orders),'final balances');
select pg_temp.denied($q$select pg_temp.step(8,'return','{"reference":"D02","quantities":[1,0,0],"reason":"Facturado"}')$q$,'23514');
create function pg_temp.credit(rev int,qty int,ref text) returns void language sql as $$
 select public.credit_purchase(md5('a')::uuid,md5('po')::uuid,rev,
   jsonb_build_object('reference',ref,'quantities',jsonb_build_array(qty,0,0),'reason','Rotura','expense_id',
    (select id from public.operating_expenses where supplier_reference='F02')))
$$;
select pg_temp.denied($q$select pg_temp.credit(8,9,'NC1')$q$,'23514');
select pg_temp.credit(8,3,'NC1');
select pg_temp.denied($q$select pg_temp.credit(9,1,'NC1')$q$,'23505');
select pg_temp.denied($q$select pg_temp.credit(9,6,'NC2')$q$,'23514');
select pg_temp.check_true((select sum(amount-credited_amount)=813.75 from public.operating_expenses)
  and (select sum(units)=11 from public.stock_items) and
  (select purchase_quantities[1]=5 from public.operating_expenses where supplier_reference='F02'),'net credit and returned stock');
select pg_temp.denied($q$update public.operating_expenses set voided=true where supplier_reference='F02'$q$,'23514');
set local role anon;
select pg_temp.denied('select * from public.purchase_lines','42501');
rollback;

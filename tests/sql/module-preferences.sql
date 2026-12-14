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
update public.industry_profiles set purchase_offers=2,stock_depot='Centro',modules='{stock,sales}',pos_enabled=false;
select pg_temp.denied($q$select public.pos_step(md5('a')::uuid,'open',null,md5('shift')::uuid,null,'{"register":"Caja 1","opening":500,"currency":"ARS"}')$q$,'42501');
update public.industry_profiles set pos_enabled=true;
select public.pos_step(md5('a')::uuid,'open',null,md5('shift')::uuid,null,'{"register":"Caja 1","opening":500,"currency":"ARS"}');
select pg_temp.denied($q$update public.industry_profiles set pos_enabled=false$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set modules='{stock}'$q$,'23514');
select pg_temp.denied($q$select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')))$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set purchase_offers=0$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set stock_depot=' '$q$,'23514');
select pg_temp.check_true(exists(select from public.industry_history where preferences->>'stock_depot'='Centro'),'history');
update public.industry_profiles set purchases_enabled=false;
select pg_temp.denied($q$insert into public.purchase_limits(organization_id,ars) values(md5('a')::uuid,42)$q$,'42501');
select pg_temp.check_true(not exists(select from public.purchase_orders) and not exists(select from public.suppliers),'disabled purchases');
select pg_temp.denied($q$select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')))$q$,'42501');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
update public.industry_profiles set purchases_enabled=true, purchase_offers=1;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true(exists(select from public.industry_profiles where not purchases_enabled and purchase_offers=2),'owner only');
update public.industry_profiles set purchases_enabled=true,purchase_offers=1;
select pg_temp.step(2,'approve',jsonb_build_object('quote_id',current_setting('sc.quote')));
select pg_temp.check_true(exists(select from public.purchase_orders where status='approved'),'reactivation retained order');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(exists(select from public.industry_profiles where stock_depot='Principal' and pos_enabled),'other company defaults');
rollback;

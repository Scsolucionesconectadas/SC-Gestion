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
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set sectors='{wine}',modules='{stock,sales}';
insert into public.stock_items(id,organization_id,sku,name,lot,expires_on)
values(md5('item')::uuid,md5('a')::uuid,'A1','Malbec','2023',current_date-5);
create function pg_temp.move(balance integer,op text,qty integer,peer text,action_id text) returns void language sql as $$
  select public.stock_control(md5('a')::uuid,md5('item')::uuid,balance,op,qty,'Inventario',peer,md5(action_id)::uuid)
$$;
select pg_temp.move(0,'count',15,null,'first');
select pg_temp.denied($q$select pg_temp.move(0,'count',1,null,'stale')$q$,'40001');
select pg_temp.denied($q$select pg_temp.move(15,'transfer',16,'Tienda','too-many')$q$,'23514');
select pg_temp.denied($q$select pg_temp.move(15,'transfer',2,' principal ','same')$q$,'23514');
select pg_temp.move(15,'transfer',6,'Tienda','to-shop');
select pg_temp.check_true((select units=9 from public.stock_items where depot='Principal'),'source balance');
select pg_temp.check_true((select units=6 and expires_on=current_date-5 from public.stock_items where depot='Tienda'),'destination');
select pg_temp.check_true((select sum(units)=15 and count(*)=2 from public.stock_items),'conservation');
select pg_temp.check_true((select count(*)=2 from public.stock_movements where transfer_id=md5('to-shop')::uuid),'linked movements');
select pg_temp.denied($q$select pg_temp.move(9,'transfer',6,'Tienda','to-shop')$q$,'23505');
select pg_temp.move(9,'transfer',1,'tienda','second');
select pg_temp.check_true((select count(*)=2 and sum(units)=15 from public.stock_items),'reuse depot');
select pg_temp.denied($q$insert into public.stock_movements(organization_id,item_id,kind,units,unit_price,currency) values(md5('a')::uuid,md5('item')::uuid,'sale',1,100,'ARS')$q$,'23514');
select pg_temp.move(8,'count',0,null,'zero');
select pg_temp.check_true((select counted_before=8 and counted_after=0 from public.stock_movements where id=md5('zero')::uuid),'audit');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select pg_temp.move(0,'count',1,null,'viewer')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.denied($q$select pg_temp.move(0,'count',1,null,'foreign')$q$,'42501');
set local role anon;
select pg_temp.denied($q$select pg_temp.move(0,'count',1,null,'anonymous')$q$,'42501');
rollback;

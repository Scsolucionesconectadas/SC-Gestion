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
insert into public.clients(id,organization_id,business_name) values
  (md5('client1')::uuid,md5('a')::uuid,'Test A'),(md5('client2')::uuid,md5('b')::uuid,'Test B');
update public.industry_profiles set included=array['agenda'] where organization_id=md5('b')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 and max(revision)=0 from public.industry_profiles),'profile isolation');
select pg_temp.denied($q$update public.industry_profiles set sectors='{wine}',modules='{sales}'$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set sectors='{missing}'$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set sectors='{wine,wine}'$q$,'23514');
select pg_temp.denied($q$insert into public.stock_items(organization_id,sku,name) values(md5('a')::uuid,'W','Test')$q$,'42501');
update public.industry_profiles set sectors='{beauty,cosmetics,wine}', modules='{agenda,orders,stock,sales}' where revision=0;
update public.industry_profiles set modules='{}' where revision=0;
select pg_temp.check_true((select count(*)=1 and max(revision)=1 from public.industry_history),'history and stale config');
savepoint calendar;
update public.industry_profiles set agenda_open=8,agenda_close=18,agenda_days='5',agenda_people='Ana,Pedro',agenda_rooms='Sala A,Sala B';
insert into public.depot_leads(organization_id,depot,user_id) values(md5('a')::uuid,'Central',md5('owner1')::uuid);
select pg_temp.denied($q$insert into public.depot_leads(organization_id,depot,user_id)
  values(md5('a')::uuid,'Otro',md5('owner2')::uuid)$q$,'42501');
create function pg_temp.book(at_time timestamp,person text,room text) returns void language sql as $$
  insert into public.service_jobs(organization_id,kind,client_id,title,resource,professional,starts_at,minutes)
    values(md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno',room,person,at_time,30)
$$;
select pg_temp.book('2027-02-01 08:00','Ana','Sala A');
select pg_temp.denied($q$select pg_temp.book('2027-02-01 08:15',' ana ','Sala B')$q$,'23P01');
select pg_temp.denied($q$select pg_temp.book('2027-02-01 07:45','Ana','Sala B')$q$,'23514');
select pg_temp.denied($q$select pg_temp.book('2027-02-06 08:00','Ana','Sala B')$q$,'23514');
select pg_temp.book('2027-02-01 08:30','Ana','Sala B');
insert into public.service_jobs(organization_id,kind,blocked,title,professional,starts_at,minutes)
  values(md5('a')::uuid,'agenda',true,'blocked','Ana','2027-02-01 10:00',90);
select pg_temp.denied($q$update public.service_jobs set starts_at='2027-02-01 10:30' where resource='Sala A'$q$,'23P01');
update public.service_jobs set starts_at='2027-02-01 11:30' where resource='Sala A';
update public.service_jobs set status='confirmed' where resource='Sala A';
update public.service_jobs set status='cancelled',missed=true where resource='Sala A';
select pg_temp.book('2027-02-01 11:30','Pedro','Sala A');
rollback to calendar;

insert into public.service_jobs(id,organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('visit')::uuid,md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno','Sala 1','2027-01-10 10:00',60),
 (md5('order')::uuid,md5('a')::uuid,'orders',md5('client1')::uuid,'Pedido','Sala 1','2027-01-10 10:00',60);
select pg_temp.denied($q$insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno',' sala 1 ','2027-01-10 09:55',15)$q$,'23P01');
select pg_temp.denied($q$insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('a')::uuid,'agenda',md5('client2')::uuid,'Turno','Sala 2','2027-01-10 09:55',15)$q$,'42501');
select pg_temp.denied($q$update public.service_jobs set status='done'$q$,'23514');
update public.service_jobs set status='confirmed' where kind='agenda';
update public.service_jobs set status='arrived' where kind='agenda';
select pg_temp.denied($q$update public.service_jobs set status='arrived' where kind='agenda'$q$,'23514');
update public.service_jobs set status='started' where kind='orders';
update public.service_jobs set status='ready' where kind='orders';
update public.service_jobs set status='done';
select pg_temp.denied($q$update public.service_jobs set status='new'$q$,'23514');
insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno','Sala 1','2027-01-10 11:00',30);
update public.service_jobs set status='cancelled' where status='new';
insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno','Sala 1','2027-01-10 11:00',30);

insert into public.stock_items(id,organization_id,sku,name) values(md5('wine')::uuid,md5('a')::uuid,'Mal-25','Malbec');
select pg_temp.denied($q$update public.stock_items set units=1000$q$,'42501');
insert into public.stock_movements(id,organization_id,item_id,kind,units)
  values(md5('in')::uuid,md5('a')::uuid,md5('wine')::uuid,'in',5);
insert into public.stock_movements(id,organization_id,item_id,kind,units,unit_price,currency)
  values(md5('sale')::uuid,md5('a')::uuid,md5('wine')::uuid,'sale',3,2500,'ARS');
select pg_temp.denied($q$insert into public.stock_movements(id,organization_id,item_id,kind,units,unit_price,currency)
 values(md5('sale')::uuid,md5('a')::uuid,md5('wine')::uuid,'sale',3,2500,'ARS')$q$,'23505');
select pg_temp.denied($q$insert into public.stock_movements(organization_id,item_id,kind,units)
 values(md5('a')::uuid,md5('wine')::uuid,'out',3)$q$,'23514');
select pg_temp.check_true((select units=2 from public.stock_items),'atomic balance');

select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
update public.industry_profiles set modules='{}';
select pg_temp.check_true((select count(*)=1 from public.stock_items),'reader sees stock');
select pg_temp.check_true((select count(*)=1 and max(kind)='in' from public.stock_movements),'price hidden');
select pg_temp.check_true((select count(*)=0 from public.industry_history),'owner audit');
select pg_temp.denied($q$insert into public.stock_movements(organization_id,item_id,kind,units)
 values(md5('a')::uuid,md5('wine')::uuid,'out',1)$q$,'42501');

select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.denied($q$update public.industry_profiles set included='{stock}'$q$,'42501');
select pg_temp.denied($q$update public.industry_profiles set sectors='{wine}',modules='{stock}'$q$,'23514');
update public.industry_profiles set sectors='{ophthalmology,practice}',modules='{agenda}';
select pg_temp.check_true((select count(*)=0 from public.service_jobs),'jobs isolation');
insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('b')::uuid,'agenda',md5('client2')::uuid,'Turno','Sala 1','2027-01-10 10:00',30);
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set modules='{}';
select pg_temp.check_true((select count(*)=0 from public.stock_items),'deactivation');
update public.industry_profiles set modules='{stock}';
select pg_temp.check_true((select units=2 from public.stock_items),'reactivation');
rollback;

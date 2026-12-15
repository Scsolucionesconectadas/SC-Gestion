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
grant select,insert on storage.objects to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set sectors='{beauty,cosmetics,wine}', modules='{agenda,orders,stock,sales}' where revision=0;
insert into public.stock_items(id,organization_id,sku,name) values(md5('wine')::uuid,md5('a')::uuid,'Mal-25','Malbec');
insert into public.stock_movements(id,organization_id,item_id,kind,units)
  values(md5('in')::uuid,md5('a')::uuid,md5('wine')::uuid,'in',5);
insert into public.service_jobs(id,organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('visit')::uuid,md5('a')::uuid,'agenda',md5('client1')::uuid,'Turno','Sala 1','2027-01-10 10:00',60),
 (md5('order')::uuid,md5('a')::uuid,'orders',md5('client1')::uuid,'Pedido','Sala 1','2027-01-10 10:00',60);
insert into public.stock_movements(id,organization_id,item_id,kind,units,unit_price,currency)
  values(md5('sale')::uuid,md5('a')::uuid,md5('wine')::uuid,'sale',3,2500,'ARS');
insert into public.record_notes(id,organization_id,appointment_id,body)
 values(md5('note')::uuid,md5('a')::uuid,md5('visit')::uuid,'Confirmación');
select pg_temp.denied($q$insert into public.record_notes(id,organization_id,appointment_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('order')::uuid,'Wrong kind')$q$,'42501');
select pg_temp.denied($q$insert into public.record_notes(id,organization_id,movement_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('sale')::uuid,'Wrong module')$q$,'42501');
select pg_temp.denied($q$insert into public.record_notes(id,organization_id,movement_id,body,mentions)
 values(gen_random_uuid(),md5('a')::uuid,md5('in')::uuid,'Cross tenant',array[md5('owner2')::uuid])$q$,'22023');
insert into storage.objects(bucket_id,owner_id,name,metadata) values('work-evidence',auth.uid()::text,
 md5('a')::uuid::text||'/stock/'||md5('in')::uuid::text||'/'||md5('proof')::uuid::text,'{"mimetype":"image/png","size":1234}');
insert into public.record_notes(id,organization_id,movement_id,body,file_name,file_type,mentions)
 values(md5('proof')::uuid,md5('a')::uuid,md5('in')::uuid,'Stock','lote.png','image/png',array[md5('reader')::uuid]);
insert into public.record_notes(id,organization_id,sale_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('sale')::uuid,'Venta');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.record_notes),'stock only');
select pg_temp.check_true(exists(select from storage.objects where bucket_id='work-evidence'),'read stock file');
select pg_temp.check_true(exists(select from notifications where entity_type='record_stock' and entity_id=md5('in')::uuid),'open mention');
select pg_temp.denied($q$insert into public.record_notes(id,organization_id,movement_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('in')::uuid,'Read only')$q$,'42501');
reset role;
update memberships set active=false where user_id=md5('reader')::uuid;
set local role authenticated;
select pg_temp.check_true(not exists(select from record_notes) and not exists(select from storage.objects where bucket_id='work-evidence'),'revoked');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from record_notes) and not exists(select from storage.objects where bucket_id='work-evidence'),'isolation');
rollback;

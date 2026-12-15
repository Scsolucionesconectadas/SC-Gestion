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
  (md5('a')::uuid,md5('reader')::uuid,'viewer','{"employees.view":true,"employees.records":false,"stock.view":true,"sales.view":false,"organization.manage":true}');
insert into public.clients(id,organization_id,business_name) values
  (md5('client1')::uuid,md5('a')::uuid,'Test A'),(md5('client2')::uuid,md5('b')::uuid,'Test B');
grant select,insert on storage.objects to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);

insert into public.employees(organization_id,full_name,department,job_title)
 values(md5('a')::uuid,'Test','Taller','Técnico');
select set_config('sc.staff',(select id::text from public.employees),true);
update organizations set settings='{"work":{"keepMonths":12,"reviewFiles":true}}' where id=md5('a')::uuid;
insert into storage.objects(bucket_id,owner_id,name,metadata) values('work-evidence',auth.uid()::text,
 md5('a')::uuid::text||'/staff/'||current_setting('sc.staff')::uuid::text||'/'||md5('proof')::uuid::text,'{"mimetype":"image/png","size":1234}');
insert into public.record_notes(id,organization_id,employee_id,body,file_name,file_type,file_kind)
 values(md5('proof')::uuid,md5('a')::uuid,current_setting('sc.staff')::uuid,'Constancia','ejemplo.png','image/png','certificate');
select pg_temp.check_true((select review_state='pending' and keep_until=((now() at time zone 'America/Argentina/Buenos_Aires')::date+interval '12 months')::date from record_notes),'policy snapshot');
select pg_temp.denied($q$update record_notes set review_state='approved'$q$,'42501');
select pg_temp.denied($q$select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'approved')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(exists(select from employees) and not exists(select from record_notes) and not exists(select from storage.objects),'directory is not HR');
select pg_temp.denied($q$select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'approved')$q$,'42501');
reset role;
update memberships set role='owner' where user_id=md5('reader')::uuid;
set local role authenticated;
select pg_temp.check_true(exists(select from storage.objects where bucket_id='work-evidence'),'other owner can read');
select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'approved');
select pg_temp.denied($q$select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'rejected')$q$,'40001');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.denied($q$select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'revoke')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select decide_record_file(md5('a')::uuid,md5('proof')::uuid,'revoke');
select pg_temp.check_true(not exists(select from storage.objects) and
 (select revoked_by=auth.uid() and reviewed_by=md5('reader')::uuid and review_state='approved' from record_notes),'revoked, decision preserved');
rollback;

-- Disposable PostgreSQL / Supabase only. Fixtures and operations roll back.
begin;
select set_config('sc.org_a',gen_random_uuid()::text,true);
select set_config('sc.org_b',gen_random_uuid()::text,true);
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
  (current_setting('sc.org_a')::uuid,'Empresa A','pilot-a'),(current_setting('sc.org_b')::uuid,'Empresa B','pilot-b');
insert into public.memberships(organization_id,user_id,role,permission_overrides) values
  (current_setting('sc.org_a')::uuid,md5('owner1')::uuid,'owner','{}'),(current_setting('sc.org_b')::uuid,md5('owner2')::uuid,'owner','{}'),
  (current_setting('sc.org_a')::uuid,md5('reader')::uuid,'viewer','{"stock.view":true,"sales.view":false,"organization.manage":true}');
insert into private.sc_operators(user_id,home_id) values(md5('owner1')::uuid,current_setting('sc.org_a')::uuid);
-- This local Storage stub has no default grants and starts without RLS.
-- Use the policies from the real migrations. Everything in this test rolls back.
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select on storage.objects to authenticated;
insert into storage.objects(id,bucket_id,name)
  select gen_random_uuid(),bucket,current_setting('sc.org_'||company)||'/'||gen_random_uuid()::text||extension
  from (values ('a'),('b')) companies(company)
  cross join (values ('staff-portraits','.jpg'),('organization-documents','.pdf')) files(bucket,extension);
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true((select count(distinct bucket_id)=2 and bool_and(name like current_setting('sc.org_a')::uuid::text||'/%')
  from storage.objects),'company A documents and photos');

insert into public.staff_catalog(organization_id,kind,label) values
 (current_setting('sc.org_a')::uuid,'branch','Norte'),(current_setting('sc.org_a')::uuid,'cost_center','Servicios'),(current_setting('sc.org_a')::uuid,'position','Coordinador');
select pg_temp.denied($q$insert into public.staff_catalog(organization_id,kind,label) values(current_setting('sc.org_a')::uuid,'branch',' norte ')$q$,'23505');
insert into public.employees(organization_id,full_name,department,job_title,branch_id,profile_id)
select organization_id,'Test A','Atención','Coordinador',id,md5('reader')::uuid from public.staff_catalog where kind='branch';
select set_config('sc.employee',(select id::text from public.employees),true);
select pg_temp.denied($q$update public.employees set cost_center_id=branch_id$q$,'23514');
select pg_temp.denied($q$update public.employees set profile_id=md5('owner2')::uuid$q$,'23514');
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title,profile_id)
  values(current_setting('sc.org_a')::uuid,'Test B','Ventas','Asistente',md5('reader')::uuid)$q$,'23505');
insert into public.staff_catalog(organization_id,kind,label) values(current_setting('sc.org_a')::uuid,'title','Supervisión');
update public.employees set title_id=(select id from public.staff_catalog where kind='title'),
  position_id=(select id from public.staff_catalog where kind='position');
select pg_temp.denied($q$update public.employees set title_id=position_id$q$,'23514');
update public.staff_catalog set label='Gerencia',active=false where kind='title' and revision=1;
select pg_temp.check_true((select c.revision=2 and not c.active from public.staff_catalog c join public.employees e
  on e.title_id=c.id),'archived link preserved');
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title,title_id)
  select organization_id,'Test B','Ventas','Asistente',id from public.staff_catalog where kind='title'$q$,'23514');
select pg_temp.denied($q$update public.employees set photo_path=current_setting('sc.org_b')::uuid::text||'/'||gen_random_uuid()::text||'.jpg'$q$,'23514');
update public.employees set photo_path=organization_id::text||'/'||gen_random_uuid()::text||'.jpg';
select pg_temp.check_true((select private.staff_photo_access(photo_path,true) from public.employees),'owner uploads');
select pg_temp.check_true(not private.staff_photo_access(current_setting('sc.org_b')::uuid::text||'/'||gen_random_uuid()::text||'.jpg',false),'other company photos');
select pg_temp.check_true(not private.staff_photo_access('../invalid.jpg',true),'invalid path');
insert into public.staff_files(organization_id,employee_id,file_number,contract_kind,starts_on)
values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'L-1','permanent','2026-10-01');
update public.staff_files set contract_kind='term',ends_on='2027-01-31' where revision=1;
select pg_temp.check_true((select revision=2 from public.staff_files),'file revision');
select pg_temp.denied($q$update public.staff_files set ends_on='2026-09-30'$q$,'23514');
insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on,minutes)
values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'attendance','2026-10-02','2026-10-02',450);
select pg_temp.check_true((select status='approved' and decided_by=auth.uid() from public.staff_days),'attendance');
insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'vacation','2026-11-01','2026-11-10');
select pg_temp.denied($q$insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
 values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'leave','2026-11-10','2026-11-11')$q$,'23P01');
update public.staff_days set status='rejected' where kind='vacation';
select pg_temp.denied($q$update public.staff_days set status='approved' where kind='vacation'$q$,'23514');
insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'leave','2026-11-10','2026-11-11');
update public.staff_days set status='approved' where kind='leave';
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true((select count(distinct bucket_id)=2 and bool_and(name like current_setting('sc.org_b')::uuid::text||'/%')
  from storage.objects),'company B documents and photos');
select pg_temp.check_true((select count(*)=0 from public.staff_catalog),'other catalog');
select pg_temp.check_true((select count(*)=0 from public.staff_files),'other files');
select pg_temp.check_true((select count(*)=0 from public.staff_days),'other days');
select pg_temp.denied($q$insert into public.staff_files(organization_id,employee_id,file_number,contract_kind,starts_on)
values(current_setting('sc.org_b')::uuid,current_setting('sc.employee')::uuid,'L-1','permanent','2026-10-01')$q$,'23514');
reset role;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.memberships set permission_overrides='{"employees.view":true,"employees.write":true}' where user_id=md5('reader')::uuid;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$update public.memberships set permission_overrides='{"employees.records":true}' where user_id=md5('reader')::uuid$q$,'42501');
set local role authenticated;
select pg_temp.check_true((select count(*)=4 from public.staff_catalog),'catalog viewer');
select pg_temp.denied($q$insert into public.staff_catalog(organization_id,kind,label)
  values(current_setting('sc.org_a')::uuid,'title','No permitido')$q$,'42501');
update public.staff_catalog set active=true where kind='title';
select pg_temp.check_true((select not active from public.staff_catalog where kind='title'),'HR editor cannot reactivate');
select pg_temp.check_true((select count(*)=0 from public.staff_files),'file restricted');
select pg_temp.check_true((select count(*)=0 from public.staff_days),'days restricted');
reset role;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.memberships set permission_overrides='{"employees.view":true,"employees.records":true}' where user_id=md5('reader')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.staff_files),'authorized files');
select pg_temp.check_true((select private.staff_photo_access(photo_path,false) and not private.staff_photo_access(photo_path,true)
  from public.employees),'read-only portrait access');
select pg_temp.check_true((select count(*)=3 from public.staff_days),'authorized days');
select pg_temp.denied('delete from public.staff_days','42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.employees(organization_id,full_name,department,job_title)
  values(current_setting('sc.org_a')::uuid,'Test B','Atención','Agente'),(current_setting('sc.org_a')::uuid,'Test C','Ventas','Asistente');
select set_config('sc.b',(select id::text from public.employees where full_name='Test B'),true);
select set_config('sc.c',(select id::text from public.employees where full_name='Test C'),true);
update public.industry_profiles set coverage_required=true where organization_id=current_setting('sc.org_a')::uuid;
select pg_temp.check_true(exists(select from public.industry_history where organization_id=current_setting('sc.org_a')::uuid
  and preferences @> '{"coverage_required":true}'),'coverage rule history');
insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
  values(current_setting('sc.org_a')::uuid,current_setting('sc.employee')::uuid,'vacation','2090-03-30','2090-04-03');
select pg_temp.denied($q$update public.staff_days set status='approved' where status='pending'$q$,'23514');
select pg_temp.denied($q$update public.staff_days set status='approved',replacement_id=employee_id where status='pending'$q$,'23514');
select pg_temp.denied($q$update public.staff_days set status='approved',replacement_id=md5('outside')::uuid where status='pending'$q$,'23514');
update public.staff_days set status='approved',replacement_id=current_setting('sc.b')::uuid where status='pending';
select pg_temp.denied($q$update public.employees set active=false where id=current_setting('sc.b')::uuid$q$,'23514');
select pg_temp.denied($q$insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
  values(current_setting('sc.org_a')::uuid,current_setting('sc.b')::uuid,'leave','2090-04-03','2090-04-05')$q$,'23P01');
select pg_temp.denied($q$insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on,replacement_id)
  values(current_setting('sc.org_a')::uuid,current_setting('sc.c')::uuid,'leave','2090-03-29','2090-03-30',current_setting('sc.b')::uuid)$q$,'23P01');
select pg_temp.denied($q$insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on,replacement_id)
  values(current_setting('sc.org_a')::uuid,current_setting('sc.c')::uuid,'leave','2090-04-01','2090-04-02',current_setting('sc.employee')::uuid)$q$,'23P01');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
update public.staff_days set replacement_id=current_setting('sc.c')::uuid where starts_on='2090-03-30';
select pg_temp.check_true((select coverage_by=auth.uid() and decided_by=md5('owner1')::uuid
  from public.staff_days where starts_on='2090-03-30'),'replacement preserves approval');
insert into public.staff_days(organization_id,employee_id,kind,starts_on,ends_on)
  values(current_setting('sc.org_a')::uuid,current_setting('sc.b')::uuid,'leave','2090-04-03','2090-04-05');
set local role anon;
select pg_temp.denied('select * from public.staff_files','42501');
rollback;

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
insert into auth.users(id,email,email_confirmed_at) values
  (md5('buyer')::uuid,'buyer@example.invalid',now()),(md5('other')::uuid,'other@example.invalid',now());
insert into public.clients(id,organization_id,business_name,email) values
  (md5('client')::uuid,md5('a')::uuid,'Cliente A','buyer@example.invalid'),
  (md5('clientb')::uuid,md5('b')::uuid,'Cliente B','buyer@example.invalid');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.projects(id,organization_id,client_id,name)
 values(md5('pr')::uuid,md5('a')::uuid,md5('client')::uuid,'Proyecto');
insert into public.support_tickets(id,organization_id,client_id,subject,description,assigned_to,priority,target_on)
 values(md5('t')::uuid,md5('a')::uuid,md5('client')::uuid,'Consulta','Privado',auth.uid(),'normal','2027-02-04');
update public.industry_profiles set sectors='{beauty}',modules='{orders}' where organization_id=md5('a')::uuid;
insert into public.service_jobs(id,organization_id,kind,client_id,title,resource,starts_at,minutes)
 values(md5('job')::uuid,md5('a')::uuid,'orders',md5('client')::uuid,'Visita','Equipo','2027-02-01 12:00',45);
update public.organizations set settings='{"work":{"delivery":"acceptance"}}' where id=md5('a')::uuid;
update public.memberships set permission_overrides='{"projects.view":true,"projects.write":false}' where user_id=md5('reader')::uuid;
grant select,insert on storage.objects to authenticated;
set local role authenticated;
select set_config('sc.access',public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',null,'buyer@example.invalid','{projects,support}',7)->>'id',true);
select public.add_support_message(md5('a')::uuid,md5('t')::uuid,1,'answer','Privado anterior');
select public.add_support_message(md5('a')::uuid,md5('t')::uuid,2,'note','Privado nota');
select public.share_ticket_reply(md5('a')::uuid,md5('t')::uuid,3,'Listo para revisar');
select pg_temp.denied($q$select public.share_ticket_reply(md5('a')::uuid,md5('t')::uuid,3,'Versión vieja')$q$,'40001');
insert into public.work_entries(id,organization_id,project_id,body,mentions)
 values(md5('one')::uuid,md5('a')::uuid,md5('pr')::uuid,'Privado avance',array[md5('reader')::uuid,md5('reader')::uuid]);
insert into public.work_entries(id,organization_id,ticket_id,body)
 values(md5('two')::uuid,md5('a')::uuid,md5('t')::uuid,'Privado ticket');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,project_id,body,mentions)
 values(gen_random_uuid(),md5('a')::uuid,md5('pr')::uuid,'Prueba',array[md5('owner2')::uuid])$q$,'22023');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,job_id,body,kind,minutes)
 values(gen_random_uuid(),md5('a')::uuid,md5('job')::uuid,'Visita','report',30)$q$,'23514');
update public.service_jobs set status='started' where id=md5('job')::uuid;
update public.service_jobs set status='ready' where id=md5('job')::uuid;
select pg_temp.denied($q$update public.service_jobs set status='done' where id=md5('job')::uuid$q$,'23514');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,job_id,body,kind,minutes,file_name,file_type)
 values(gen_random_uuid(),md5('a')::uuid,md5('job')::uuid,'Prueba','report',45,'a.png','image/png')$q$,'23514');
insert into storage.objects(bucket_id,owner_id,name,metadata) values('work-evidence',auth.uid()::text,
 md5('a')::uuid::text||'/orders/'||md5('job')::uuid::text||'/'||md5('proof')::uuid::text,'{"mimetype":"image/png","size":1234}');
insert into public.work_entries(id,organization_id,job_id,body,kind,minutes,file_name,file_type,signed_by)
 values(md5('proof')::uuid,md5('a')::uuid,md5('job')::uuid,'Privado parte','report',45,'Privado.png','image/png','Conforme');
update public.service_jobs set status='done' where id=md5('job')::uuid;
select pg_temp.check_true(exists(select from public.service_jobs where status='done'),'delivery accepted');
select pg_temp.check_true(exists(select from storage.objects where bucket_id='work-evidence'),'team can read');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.notifications where title='Te mencionaron en una nota interna' and body not like '%Privado%'),'one notice');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,project_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('pr')::uuid,'No permitido')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.work_entries) and not exists(select from storage.objects where bucket_id='work-evidence'),'portal privacy');
select pg_temp.check_true(public.client_portal()#>>'{0,support,0,replies,0,body}'='Listo para revisar'
 and public.client_portal()::text not like '%Privado%','only confirmed text');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.work_entries) and not exists(select from storage.objects where bucket_id='work-evidence'),'tenant isolation');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,project_id,body)
 values(gen_random_uuid(),md5('b')::uuid,md5('pr')::uuid,'No permitido')$q$,'42501');
reset role;
update public.industry_profiles set modules='{}' where organization_id=md5('a')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true(not exists(select from storage.objects where bucket_id='work-evidence'),'paused module');
rollback;

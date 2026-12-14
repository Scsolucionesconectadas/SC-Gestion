-- Disposable PostgreSQL / Supabase only. Fixtures and operations roll back.
begin;
create function pg_temp.check_true(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed %',label; end if; end $$;
create function pg_temp.denied(command text, expected text) returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected %', expected using errcode='ZX001';
exception when others then if sqlstate<>expected then raise; end if;
end $$;
insert into auth.users(id,email) values
  (md5('owner1')::uuid,'pilot1@example.invalid'),(md5('owner2')::uuid,'pilot2@example.invalid'),
  (md5('reader')::uuid,'reader@example.invalid');
insert into public.organizations(id,name,slug) values
  (md5('a')::uuid,'Empresa A','pilot-a'),(md5('b')::uuid,'Empresa B','pilot-b');
insert into public.memberships(organization_id,user_id,role,permission_overrides) values
  (md5('a')::uuid,md5('owner1')::uuid,'owner','{}'),(md5('b')::uuid,md5('owner2')::uuid,'owner','{}'),
  (md5('a')::uuid,md5('reader')::uuid,'viewer','{"tasks.view":true,"documents.view":true,"documents.write":false,"tasks.write":false}');
insert into public.tasks(id,organization_id,title) values
  (md5('task')::uuid,md5('a')::uuid,'Demo'),(md5('other')::uuid,md5('b')::uuid,'Otro');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
set local role authenticated;
select public.attach_task_file(md5('a')::uuid,md5('task')::uuid,md5('file')::uuid,'Guía.pdf','application/pdf',98);
select pg_temp.check_true((select count(*)=1 from public.task_documents),'owner can link');
select pg_temp.denied($$select public.attach_task_file(md5('a')::uuid,md5('other')::uuid,md5('foreign')::uuid,'Ajeno','image/png',98)$$,'23503');
select pg_temp.check_true(not exists(select from public.documents where id=md5('foreign')::uuid),'atomic document');
select pg_temp.denied($$select public.attach_task_file(md5('a')::uuid,md5('task')::uuid,md5('wrong')::uuid,'Archivo','image/svg+xml',15)$$,'22023');
select pg_temp.denied($$insert into public.task_comments(task_id,organization_id,author_id,body,mentions)
  values(md5('task')::uuid,md5('a')::uuid,auth.uid(),'Otra empresa',array[md5('owner2')::uuid])$$,'22023');
insert into public.task_comments(task_id,organization_id,author_id,body,mentions)
  values(md5('task')::uuid,md5('a')::uuid,auth.uid(),'Texto interno',array[md5('reader')::uuid,md5('reader')::uuid]);
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.task_documents),'viewer reads');
select pg_temp.check_true((select count(*)=1 from public.notifications where title='Te mencionaron en una tarea' and body not like '%Texto interno%'),'notification deduplicated and private');
delete from public.task_documents;
select pg_temp.check_true((select count(*)=1 from public.task_documents),'cannot unlink as reader');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.task_documents),'isolation');
reset role;
update public.memberships set permission_overrides='{"tasks.view":false,"documents.view":true}' where user_id=md5('reader')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.task_documents),'permission revoked');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($$insert into public.task_comments(task_id,organization_id,author_id,body,mentions)
  values(md5('task')::uuid,md5('a')::uuid,auth.uid(),'Sin acceso',array[md5('reader')::uuid])$$,'22023');
delete from public.task_documents;
select pg_temp.check_true(not exists(select from public.task_documents) and exists(select from public.documents where id=md5('file')::uuid),'unlink keeps original');
rollback;

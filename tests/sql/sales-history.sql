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
insert into public.prospects(id,organization_id,business_name) values(md5('p')::uuid,md5('a')::uuid,'Prueba CRM');
insert into public.proposals(id,organization_id,prospect_id,document_code,version,title,status,created_by)
 values(md5('q')::uuid,md5('a')::uuid,md5('p')::uuid,'PRE-TEST',2,'Visita','aprobada',auth.uid());
update public.memberships set permission_overrides='{"crm.view":true,"crm.write":false,"quotes.view":false,"clients.view":false}'
  where user_id=md5('reader')::uuid;
grant select,insert on storage.objects to authenticated;
set local role authenticated;
select public.save_pipeline_view(md5('a')::uuid,'Por vencer','{"sales":"due","layout":"board"}');
select pg_temp.check_true(exists(select from public.pipeline_saved_views where filters->>'sales'='due'),'guardar filtro');
select pg_temp.denied($q$select public.save_pipeline_view(md5('a')::uuid,'Inválida','{"sales":"otro"}')$q$,'22023');
insert into public.work_entries(id,organization_id,prospect_id,body,mentions)
 values(md5('one')::uuid,md5('a')::uuid,md5('p')::uuid,'Privado',array[md5('reader')::uuid,md5('reader')::uuid]);
insert into public.work_entries(id,organization_id,client_id,body)
 values(md5('two')::uuid,md5('a')::uuid,md5('client')::uuid,'Ficha interna');
insert into storage.objects(name,bucket_id,owner_id,metadata)
 values(concat_ws('/',md5('a')::uuid,'proposals',md5('q')::uuid,md5('note')::uuid),'work-evidence',auth.uid()::text,'{"mimetype":"application/pdf","size":1234}');
insert into public.work_entries(id,organization_id,proposal_id,body,file_name,file_type)
 values(md5('note')::uuid,md5('a')::uuid,md5('q')::uuid,'Privado','interno.pdf','application/pdf');
select pg_temp.check_true((select count(*)=3 from public.work_entries),'tres fichas');
select pg_temp.check_true((select count(*)=1 from storage.objects),'archivo de la versión');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,proposal_id,body,mentions)
 values(gen_random_uuid(),md5('a')::uuid,md5('q')::uuid,'Inaccesible',array[md5('reader')::uuid])$q$,'22023');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,client_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('clientb')::uuid,'Ajeno')$q$,'42501');
create function pg_temp.attach(version_number integer,object_name text) returns void language sql as $$
  insert into public.email_messages(id,organization_id,created_by,to_addresses,subject,html_body,related_type,related_id,
    quote_updated_at,quote_version,attachment_paths,status)
  select md5('msg')::uuid,organization_id,auth.uid(),array['sales@example.invalid'],'Propuesta','Texto','proposal',id,updated_at,
    version_number,array[object_name],'queued' from public.proposals where id=md5('q')::uuid;
$$;
select pg_temp.denied($q$select pg_temp.attach(2,(select name from storage.objects where bucket_id='work-evidence'))$q$,'23514');
select set_config('test.path',concat_ws('/',md5('a')::uuid,md5('q')::uuid,2,auth.uid(),md5('msg')::uuid,'PRE-TEST-v2.pdf'),true);
insert into storage.objects(name,bucket_id,owner_id,metadata)
 values(current_setting('test.path'),'sales-mail',auth.uid()::text,'{"mimetype":"application/pdf","size":1200}');
select pg_temp.check_true(not exists(select from storage.objects where bucket_id='sales-mail'),'sin correo vinculado');
select pg_temp.denied($q$select pg_temp.attach(1,current_setting('test.path'))$q$,'23514');
select pg_temp.attach(2,current_setting('test.path'));
select pg_temp.check_true(exists(select from storage.objects where bucket_id='sales-mail'),'pdf del correo');
update public.email_messages set status='sent' where id=md5('msg')::uuid;
select pg_temp.denied($q$update public.email_messages set attachment_paths='{}' where id=md5('msg')::uuid$q$,'23514');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.work_entries),'solo oportunidad');
select pg_temp.check_true((select count(*)=1 from public.notifications where entity_id=md5('p')::uuid),'una mención');
select pg_temp.check_true(not exists(select from storage.objects),'sin permiso de presupuesto');
select pg_temp.denied($q$insert into public.work_entries(id,organization_id,prospect_id,body)
 values(gen_random_uuid(),md5('a')::uuid,md5('p')::uuid,'Lectura')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.work_entries) and not exists(select from storage.objects),'otra empresa');
reset role;
update public.memberships set permission_overrides=permission_overrides||'{"crm.view":false}'::jsonb where user_id=md5('reader')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.work_entries),'acceso revocado');
rollback;

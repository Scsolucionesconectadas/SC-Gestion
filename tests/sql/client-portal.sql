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
insert into public.projects(organization_id,client_id,name,description) values
  (md5('a')::uuid,md5('client')::uuid,'Entrega','PRIVADO'),
  (md5('b')::uuid,md5('clientb')::uuid,'PRIVADO','PRIVADO');
insert into public.invoices(organization_id,client_id,internal_number,description,status,total,subtotal) values
  (md5('a')::uuid,md5('client')::uuid,'DOC-1','PRIVADO','issued',125,125),
  (md5('a')::uuid,md5('client')::uuid,'PRIVADO','PRIVADO','draft',8,8);
insert into public.prospects(id,organization_id,business_name) values(md5('prospect')::uuid,md5('a')::uuid,'Cliente');
insert into public.proposals(organization_id,prospect_id,title,document_code,status,amount,converted_client_id)
  values(md5('a')::uuid,md5('prospect')::uuid,'PRIVADO','PRE-1','aceptada',100,md5('client')::uuid);
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.support_tickets(organization_id,client_id,subject,description,assigned_to,priority,target_on)
  values(md5('a')::uuid,md5('client')::uuid,'Consulta','PRIVADO',md5('owner1')::uuid,'normal','2028-02-05');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'status')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('clientb')::uuid,'status')$q$,'42501');
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',null,'other@example.invalid','{projects}',7)$q$,'23514');
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',null,'buyer@example.invalid','{internal}',7)$q$,'23514');
select set_config('sc.access',public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',null,'buyer@example.invalid','{projects,quotes,billing,support}',7)->>'id',true);
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'revoke')$q$,'40001');
select set_config('request.jwt.claim.sub',md5('other')::uuid::text,true);
select pg_temp.check_true(public.client_portal()='[]','no invite');
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.projects),'no internal data');
select pg_temp.denied('select * from private.portal_access','42501');
select pg_temp.check_true(jsonb_array_length(public.client_portal())=1 and public.client_portal()::text not like '%PRIVADO%','company and fields');
select pg_temp.check_true(public.client_portal()#>>'{0,billing,0,title}'='DOC-1' and public.client_portal()#>>'{0,quotes,0,title}'='PRE-1','published documents');
select pg_temp.check_true(public.client_portal()#>>'{0,support,0,title}'='Consulta','only subject');
savepoint approvals;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set sectors='{beauty}',modules='{orders}',order_review='required' where organization_id=md5('a')::uuid;
insert into public.service_jobs(id,organization_id,kind,client_id,title,resource,starts_at,minutes)
  values(md5('order')::uuid,md5('a')::uuid,'orders',md5('client')::uuid,'Trabajo','PRIVADO','2027-01-01 12:00',45);
select pg_temp.denied($q$update public.service_jobs set status='started'$q$,'23514');
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.denied($q$select public.review_order(md5('order')::uuid,0,true)$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',current_setting('sc.access')::uuid,'buyer@example.invalid','{orders}',7);
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(public.client_portal()#>>'{0,orders,0,status}'='pending' and public.client_portal()::text not like '%PRIVADO%','no internal resource');
select public.review_order(md5('order')::uuid,0,true);
select pg_temp.denied($q$select public.review_order(md5('order')::uuid,0,false)$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.service_jobs set status='started' where revision=1;
select pg_temp.check_true((select status='started' and decided_by=md5('buyer')::uuid from public.service_jobs),'approval then work');
rollback to approvals;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set paused_modules='{billing,support,projects,quotes}' where organization_id=md5('a')::uuid;
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(public.client_portal()#>>'{0,projects}' is null and public.client_portal()#>>'{0,quotes}' is null
  and public.client_portal()#>>'{0,billing}' is null and public.client_portal()#>>'{0,support}' is null,'paused portal');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
update public.industry_profiles set paused_modules='{}' where organization_id=md5('a')::uuid;
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(public.client_portal()#>>'{0,support,0,title}'='Consulta','restored without a new grant');
reset role;
update public.organizations set status='suspended' where id=md5('a')::uuid;
select pg_temp.check_true(public.client_portal()='[]','suspension');
update public.organizations set status='active' where id=md5('a')::uuid;
update auth.users set email_confirmed_at=null where id=md5('buyer')::uuid;
select pg_temp.check_true(public.client_portal()='[]','unconfirmed');
update auth.users set email_confirmed_at=now() where id=md5('buyer')::uuid;
update private.portal_access set granted_at=now()-interval '9 days',expires_at=now()-interval '1 day';
select pg_temp.check_true(public.client_portal()='[]','expired');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select set_config('sc.access',public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',current_setting('sc.access')::uuid,'buyer@example.invalid','{projects}',30)->>'id',true);
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(public.client_portal()#>>'{0,projects,0,title}'='Entrega' and public.client_portal()#>>'{0,billing}' is null,'scope');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'revoke',current_setting('sc.access')::uuid);
select set_config('request.jwt.claim.sub',md5('buyer')::uuid::text,true);
select pg_temp.check_true(public.client_portal()='[]','revoked');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'grant',null,'buyer@example.invalid','{projects}',7);
reset role;
update public.clients set email='changed@example.invalid' where id=md5('client')::uuid;
select pg_temp.check_true(not exists(select from private.portal_access where revoked_at is null),'permanent closure on email change');
set local role anon;
select pg_temp.denied('select public.client_portal()','42501');
select pg_temp.denied($q$select public.manage_client_portal(md5('a')::uuid,md5('client')::uuid,'status')$q$,'42501');
rollback;

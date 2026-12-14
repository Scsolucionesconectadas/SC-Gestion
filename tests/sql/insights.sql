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
  (md5('a')::uuid,md5('reader')::uuid,'viewer','{"stock.view":true,"sales.view":false,"organization.manage":true}');
insert into public.clients(id,organization_id,business_name,email) values
  (md5('client')::uuid,md5('a')::uuid,'Cliente A','buyer@example.invalid'),
  (md5('clientb')::uuid,md5('b')::uuid,'Cliente B','buyer@example.invalid');

insert into public.invoices(organization_id,client_id,internal_number,description,status,total,subtotal) values
  (md5('a')::uuid,md5('client')::uuid,'DOC-1','PRIVADO','issued',125,125),
  (md5('a')::uuid,md5('client')::uuid,'PRIVADO','PRIVADO','draft',8,8);
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.clients(organization_id,business_name,created_at)
  select md5('a')::uuid,'Ejemplo '||n,now()-case when n=8 then interval '9 days' else interval '1 day' end from generate_series(1,8) n;
insert into public.tasks(organization_id,assigned_to,created_by,title)
  select md5('a')::uuid,md5(n)::uuid,md5('owner1')::uuid,n from unnest(array['owner1','reader']) n;
update public.industry_profiles set sectors='{services}',modules='{agenda,orders,stock}' where organization_id=md5('a')::uuid;
insert into public.service_jobs(organization_id,kind,client_id,title,resource,starts_at,minutes,created_by)
  values(md5('a')::uuid,'agenda',md5('client')::uuid,'PRIVADO','Sala',now(),30,md5('owner1')::uuid);
set local role authenticated;
select pg_temp.check_true((public.company_insight(md5('a')::uuid,'tasks')->>'total')::int=1,'mine only');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'agenda')::text not like '%PRIVADO%','agenda redacted');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,k)->>'total'='0','empty '||k)
  from unnest(array['orders','stock','today','follow','quotes']) k;
select pg_temp.check_true((select r->>'total'='8' and r->>'previous'='1' and jsonb_array_length(r->'rows')=6
  and r::text not like '%Cliente B%' from public.company_insight(md5('a')::uuid,'clients','report',7) r),'comparison and scope');
select pg_temp.check_true(jsonb_array_length(public.company_insight(md5('a')::uuid,'clients','report',7,1)->'rows')=2,'page two');
select public.register_invoice_payment(md5('payment')::uuid,md5('a')::uuid,
  (select id from public.invoices where internal_number='DOC-1'),25,now(),'transfer','PRIVADO',null);
select pg_temp.check_true((select (r#>>'{money,ARS}')::numeric=100 and r->>'undated'='1' and r::text not like '%PRIVADO%'
  from public.company_insight(md5('a')::uuid,'billing','report') r),'partial, draft, no date');
select pg_temp.denied($q$select public.company_insight(md5('b')::uuid,'clients')$q$,'42501');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'other')$q$,'42501');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','report',3)$q$,'22023');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','report',0,200)$q$,'22023');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','save',7,0,0,'expand',0)$q$,'22023');
select pg_temp.denied('select * from private.insight_events','42501');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','preview',7,0,8,'expand',0)->>'effect'='expand','inclusive threshold');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','report',7)#>>'{rule,revision}'='0','preview not saved');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','save',7,0,8,'expand',0)#>>'{rule,revision}'='1','owner');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','save',7,0,8,'off',0)$q$,'40001');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','report',30)->>'effect' is null,'period mismatch');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','report',7)->>'effect'='expand','applied');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','save',7,0,8,'off',1)#>>'{rule,effect}'='off','deactivated');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','report',7)->>'effect' is null,'no longer applied');
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','history')::text not like '%Cliente%','no names');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(public.company_insight(md5('a')::uuid,'clients','history')='[]','own logs');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','preview',7,0,1,'highlight',1)$q$,'42501');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'billing','report')$q$,'42501');
reset role;
update public.memberships set permission_overrides='{"billing.view":true,"clients.view":false,"reports.view":false}'
  where user_id=md5('reader')::uuid;
set local role authenticated;
select pg_temp.check_true((select r#>>'{rows,0,title}'='DOC-1' and r::text not like '%Cliente A%'
  from public.company_insight(md5('a')::uuid,'billing') r),'billing does not grant directory access');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'billing','report')$q$,'42501');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients')$q$,'42501');
reset role;
update public.memberships set active=false where user_id=md5('reader')::uuid;
update public.industry_profiles set paused_modules='{tasks,support}' where organization_id=md5('a')::uuid;
set local role authenticated;
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients','history')$q$,'42501');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'billing')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'tasks')$q$,'42501');
reset role;
insert into private.insight_events(organization_id,actor,topic,operation,period_days,page_no)
  select md5('a')::uuid,md5('owner1')::uuid,'clients','report',0,0 from generate_series(1,60);
set local role authenticated;
select pg_temp.check_true(jsonb_array_length(public.company_insight(md5('a')::uuid,'clients','history'))=20,'bounded history');
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients')$q$,'P0001');
set local role anon;
select pg_temp.denied($q$select public.company_insight(md5('a')::uuid,'clients')$q$,'42501');
rollback;

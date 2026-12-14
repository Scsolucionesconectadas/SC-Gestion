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
insert into private.sc_operators(user_id,home_id) values(md5('owner1')::uuid,md5('a')::uuid);
insert into public.prospects(id,organization_id,business_name) values
  (md5('retained')::uuid,md5('b')::uuid,'Retained');
insert into public.memberships(organization_id,user_id,role,permission_overrides)
  values(md5('b')::uuid,md5('reader')::uuid,'viewer','{"crm.view":true}');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.prospects),'original prospect');
select pg_temp.denied($q$update public.industry_profiles set paused_modules='{crm}'$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set paused_modules='{tasks}'$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set report_limit=0$q$,'23514');
select pg_temp.denied($q$update public.industry_profiles set excluded_modules='{}'$q$,'42501');
select pg_temp.denied($q$select public.sc_set_module_limits(md5('b')::uuid,'{}',0)$q$,'42501');
update public.industry_profiles set paused_modules='{crm,quotes,reports,projects,billing,communications,support,employees}',
  task_priority='alta',report_limit=5 where organization_id=md5('b')::uuid;
select pg_temp.check_true((select count(*)=0 from public.prospects),'paused data hidden');
select pg_temp.check_true(not private.has_org_permission(md5('b')::uuid,'projects.view')
 and not private.has_org_permission(md5('b')::uuid,'billing.manage')
 and not private.can_use_support(md5('b')::uuid,false)
 and private.has_org_permission(md5('b')::uuid,'tasks.view'),'paused capabilities override owner');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(not private.has_org_permission(md5('b')::uuid,'crm.view'),'override cannot bypass pause');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true(private.has_org_permission(md5('a')::uuid,'crm.view'),'separate company');
select pg_temp.denied($q$select public.sc_set_module_limits(md5('a')::uuid,'{}',0)$q$,'42501');
select pg_temp.denied($q$select public.sc_set_module_limits(md5('b')::uuid,'{tasks}',1)$q$,'23514');
select public.sc_set_module_limits(md5('b')::uuid,'{projects}',1);
select pg_temp.denied($q$select public.sc_set_module_limits(md5('b')::uuid,'{}',1)$q$,'23514');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.denied($q$update public.industry_profiles set paused_modules='{}'$q$,'23514');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.sc_set_module_limits(md5('b')::uuid,'{}',2);
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not private.has_org_permission(md5('b')::uuid,'projects.view'),'reinstatement needs explicit consent');
update public.industry_profiles set paused_modules='{}' where organization_id=md5('b')::uuid;
select pg_temp.check_true((select count(*)=1 from public.prospects),'reactivation restores prospect');
select pg_temp.check_true((select count(*)=4 from public.industry_history where organization_id=md5('b')::uuid and revision>0),'four events');
rollback;

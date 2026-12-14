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
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true(jsonb_array_length(public.sc_accounts())=2,'sc accounts');
select pg_temp.denied($q$select public.sc_set_plan(md5('a')::uuid,'base',0)$q$,'42501');
select public.sc_set_plan(md5('b')::uuid,'services',0);
select pg_temp.denied($q$select public.sc_set_plan(md5('b')::uuid,'base',0)$q$,'23514');
select pg_temp.check_true(public.create_guided_organization('Empresa C','pilot-c','ARS','practice',array['agenda']) is not null,'guided creation');
select pg_temp.check_true(exists(select from public.industry_profiles where sectors='{practice}' and not purchases_enabled and not pos_enabled),'practice starts without purchasing or checkout');
select pg_temp.check_true(exists(select 1 from public.industry_profiles where sectors='{practice}' and modules='{agenda}'),'guided settings');
insert into public.employees(organization_id,full_name,department,job_title)
values(md5('a')::uuid,'Uno','Dirección','Gerencia');
insert into public.employees(organization_id,full_name,department,job_title,manager_id)
select organization_id,'Dos','Comercial','Jefatura',id from public.employees where full_name='Uno';
insert into public.employees(organization_id,full_name,department,job_title,manager_id)
select organization_id,'Tres','Comercial','Ventas',id from public.employees where full_name='Dos';
select set_config('sc.test.manager',(select id::text from public.employees where full_name='Dos'),true);
select pg_temp.denied($q$update public.employees set manager_id=id where full_name='Dos'$q$,'23514');
select pg_temp.denied($q$update public.employees set manager_id=(select id from public.employees where full_name='Tres') where full_name='Uno'$q$,'23514');
select pg_temp.denied($q$update public.employees set active=false where full_name='Uno'$q$,'23514');
update public.employees set manager_id=null where full_name='Tres';
update public.employees set active=false,manager_id=null where full_name='Dos';
select pg_temp.denied($q$update public.employees set manager_id=current_setting('sc.test.manager')::uuid where full_name='Tres'$q$,'23514');
update public.employees set active=true where full_name='Dos';
select pg_temp.check_true((select revision=3 and active from public.employees where full_name='Dos'),'revision');
select pg_temp.denied('delete from public.employees','42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(public.sc_accounts()='[]'::jsonb,'ordinary owner');
select pg_temp.denied($q$select public.sc_set_plan(md5('a')::uuid,'services',0)$q$,'42501');
select pg_temp.check_true(exists(select 1 from public.industry_history where plan_code='services' and revision=1),'plan history');
select pg_temp.denied($q$update public.industry_profiles set plan_code='base'$q$,'42501');
update public.industry_profiles set sectors='{practice}',modules='{agenda}';
select pg_temp.check_true((select count(*)=0 from public.employees),'isolation');
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title,manager_id)
 values(md5('b')::uuid,'Otro','Otra','Ventas',current_setting('sc.test.manager')::uuid)$q$,'23514');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select public.sc_set_plan(md5('b')::uuid,'base',2)$q$,'23514');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.employees),'no access by default');
reset role;
update public.memberships set permission_overrides='{"employees.view":true}' where user_id=md5('reader')::uuid;
set local role authenticated;
select pg_temp.check_true((select count(*)=3 from public.employees),'delegated read');
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title)
 values(md5('a')::uuid,'Sin permiso','Otra','Ventas')$q$,'42501');
update public.employees set full_name='Cambio';
select pg_temp.check_true(not exists(select 1 from public.employees where full_name='Cambio'),'read only');
set local role anon;
select pg_temp.denied('select * from public.employees','42501');
select pg_temp.denied('select public.sc_accounts()','42501');
rollback;

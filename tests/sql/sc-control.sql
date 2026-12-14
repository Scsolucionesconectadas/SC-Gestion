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
select pg_temp.denied($q$select public.sc_change_subscription(md5('a')::uuid,3,null,'suspended',1)$q$,'42501');
select public.sc_change_subscription(md5('b')::uuid,1,'2027-01-31','active',1);
select pg_temp.denied($q$select public.sc_change_subscription(md5('b')::uuid,5,null,'active',1)$q$,'40001');
select pg_temp.check_true((select count(*)=1 from public.organizations),'SC does not gain client membership');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.denied($q$select public.create_organization('Otra','otra','ARS')$q$,'42501');
select pg_temp.denied($q$select public.create_guided_organization('Otra','otra','ARS','wine','{stock}')$q$,'42501');
select pg_temp.denied($q$select private.sc_create_organization('Otra','otra','ARS')$q$,'42501');
select pg_temp.denied($q$insert into public.organizations(name,slug) values('Otra','otra')$q$,'42501');
select pg_temp.denied($q$update public.organizations set status='suspended'$q$,'42501');
select pg_temp.denied($q$update public.organizations set slug='soluciones-conectadas'$q$,'42501');
select pg_temp.denied($q$select public.sc_change_subscription(md5('b')::uuid,10,null,'active',2)$q$,'42501');
select pg_temp.denied('select * from private.sc_events','42501');
select pg_temp.denied($q$select public.sc_account_history(md5('b')::uuid)$q$,'42501');
reset role;
insert into public.memberships(organization_id,user_id,role,active) values(md5('b')::uuid,md5('reader')::uuid,'viewer',false);
select pg_temp.denied($q$update public.memberships set active=true where user_id=md5('reader')::uuid and organization_id=md5('b')::uuid$q$,'23514');
select pg_temp.denied($q$insert into public.memberships(organization_id,user_id,role) values(md5('b')::uuid,md5('owner1')::uuid,'admin')$q$,'23514');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.sc_change_subscription(md5('b')::uuid,2,null,'suspended',2);
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.organizations),'suspended company inaccessible');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select public.sc_change_subscription(md5('b')::uuid,2,null,'active',3);
select public.sc_set_plan(md5('b')::uuid,'base',0);
select pg_temp.check_true(jsonb_array_length(public.sc_account_history(md5('b')::uuid))=4,'four changes');
select pg_temp.check_true(public.sc_account_history(md5('b')::uuid)->0->>'after'='base','most recent plan');
select pg_temp.check_true(public.sc_account_history(md5('a')::uuid)='[]'::jsonb,'no cross-account history');
select public.create_guided_organization('Empresa prueba','demo-prueba','ARS','wine','{stock}');
select pg_temp.check_true(jsonb_array_length(public.sc_accounts())=3,'new account visible');
select pg_temp.denied($q$select public.create_guided_organization('Inválida','demo-invalid','ARS','wrong','{stock}')$q$,'23514');
reset role;
select pg_temp.check_true((select count(*)=3 from public.organizations),'atomic failure');
select pg_temp.check_true((select count(*)=5 from private.sc_events),'audit');
update public.memberships set active=true where user_id=md5('reader')::uuid and organization_id=md5('b')::uuid;
set local role authenticated;
select pg_temp.denied($q$select public.sc_change_subscription(md5('b')::uuid,1,null,'active',4)$q$,'23514');
reset role;
update public.memberships set active=false where user_id=md5('owner1')::uuid and organization_id=md5('a')::uuid;
set local role authenticated;
select pg_temp.denied($q$select public.create_organization('Nueva','nueva')$q$,'42501');
select pg_temp.check_true(public.sc_accounts()='[]'::jsonb,'revocation without changing session');
select pg_temp.denied($q$select public.sc_account_history(md5('b')::uuid)$q$,'42501');
set local role anon;
select pg_temp.denied($q$select public.sc_account_history(md5('b')::uuid)$q$,'42501');
select pg_temp.denied($q$select public.create_organization('Nueva','nueva')$q$,'42501');
rollback;

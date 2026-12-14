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
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title)
 values (md5('a')::uuid,'Sin permiso','IT','IT')$q$,'42501');
select set_config('sc.staff_import',md5('b')::uuid::text,true);
insert into public.employees(organization_id,full_name,department,job_title)
 values (md5('b')::uuid,'Externo','IT','IT');
select set_config('sc.test.external',(select id::text from public.employees where full_name='Externo'),true);
select set_config('sc.staff_import',md5('a')::uuid::text,true);
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title)
 values (md5('a')::uuid,'Lector','IT','IT')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.employees(organization_id,full_name,department,job_title)
 values (md5('a')::uuid,'A','IT','Sistemas'),(md5('a')::uuid,'B','Administración','Gestión'),
 (md5('a')::uuid,'C','Ventas','Ventas'),(md5('a')::uuid,'D','Ventas','Soporte');
update public.employees set manager_id=(select id from public.employees where full_name='A'),
 co_manager_id=(select id from public.employees where full_name='B'),pending_username='prueba',pending_role='commercial'
 where full_name='C';
update public.employees set manager_id=(select id from public.employees where full_name='C') where full_name='D';
select pg_temp.check_true((select count(*)=4 from public.employees),'tenant isolation');
select pg_temp.check_true((select count(*)=1 from public.staff_history where after_state->>'pending_username'='prueba'
 and after_state->>'co_manager_id' is not null),'shared management audited');
select pg_temp.denied($q$update public.employees set active=false where full_name='B'$q$,'23514');
select pg_temp.denied($q$update public.employees set manager_id=(select id from public.employees where full_name='D') where full_name='B'$q$,'23514');
select pg_temp.denied($q$update public.employees set co_manager_id=(select id from public.employees where full_name='D') where full_name='C'$q$,'23514');
select pg_temp.denied($q$update public.employees set co_manager_id=manager_id where full_name='C'$q$,'23514');
select pg_temp.denied($q$update public.employees set manager_id=null where full_name='C'$q$,'23514');
select pg_temp.denied($q$update public.employees set co_manager_id=current_setting('sc.test.external')::uuid where full_name='C'$q$,'23514');
select pg_temp.denied($q$update public.employees set pending_role='owner' where full_name='C'$q$,'23514');
select pg_temp.denied($q$update public.employees set pending_username='prueba',pending_role='viewer' where full_name='D'$q$,'23505');
select pg_temp.denied($q$update public.employees set profile_id=md5('owner1')::uuid where full_name='C'$q$,'23514');
update public.employees set profile_id=md5('owner1')::uuid,pending_username=null,pending_role=null,co_manager_id=null where full_name='C';
update public.employees set active=false where full_name='B';
select pg_temp.denied($q$update public.employees set co_manager_id=(select id from public.employees where full_name='B') where full_name='C'$q$,'23514');
reset role;
select pg_temp.check_true((select count(*)=3 from auth.users) and (select count(*)=3 from public.memberships),'no access created');
rollback;

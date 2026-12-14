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
insert into public.memberships(organization_id,user_id,role) values(md5('b')::uuid,md5('owner1')::uuid,'viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
insert into public.navigation_preferences(organization_id,home_view,favorites)
values(md5('a')::uuid,'employees',array['employees','clients']),(md5('b')::uuid,'dashboard','{}');
update public.navigation_preferences set favorites='{clients}',revision=2 where organization_id=md5('a')::uuid and revision=1;
update public.navigation_preferences set favorites='{employees}',revision=2 where organization_id=md5('a')::uuid and revision=1;
select pg_temp.check_true((select favorites='{clients}' and revision=2 from public.navigation_preferences
  where organization_id=md5('a')::uuid),'stale state');
select pg_temp.check_true((select home_view='dashboard' and revision=1 from public.navigation_preferences
  where organization_id=md5('b')::uuid),'other company');
select pg_temp.denied($q$update public.navigation_preferences set favorites='{invalid}'$q$,'23514');
select pg_temp.denied($q$update public.navigation_preferences set home_view='external'$q$,'23514');
select pg_temp.denied($q$delete from public.navigation_preferences$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.navigation_preferences),'owner has no visibility into another member');
select pg_temp.denied($q$insert into public.navigation_preferences(organization_id) values(md5('a')::uuid)$q$,'42501');
select pg_temp.denied($q$insert into public.navigation_preferences(organization_id,user_id) values(md5('b')::uuid,md5('owner1')::uuid)$q$,'42501');
reset role;
update public.memberships set active=false where user_id=md5('owner1')::uuid and organization_id=md5('b')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.check_true((select count(*)=1 from public.navigation_preferences),'revoked membership');
rollback;

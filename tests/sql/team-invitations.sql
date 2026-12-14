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
insert into public.industry_profiles(organization_id) values(md5('a')::uuid) on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select public.team_invitation(md5('a')::uuid,'list')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select public.team_invitation(md5('b')::uuid,'list')$q$,'42501');
select pg_temp.denied($q$select public.resolve_staff_invite('invalid','other@example.org')$q$,'42501');
select pg_temp.denied($q$select public.team_invitation(md5('a')::uuid,'create',
  '{"name":"Test User","username":"test2","email":"person@example.org","role":"owner"}')$q$,'23514');
insert into public.employees(organization_id,full_name,job_title,department,pending_username,pending_role)
  values(md5('a')::uuid,'Test User','Ventas','Test','test2','commercial');
select pg_temp.check_true(jsonb_array_length(public.team_invitation(md5('a')::uuid,'list')->'employees')=1,'employee');
select set_config('sc.details',jsonb_build_object('employee',id,'username','test2','role','commercial','email','person@example.org')::text,true)
  from public.employees where full_name='Test User';
select pg_temp.denied($q$select public.team_invitation(md5('a')::uuid,'create',current_setting('sc.details')::jsonb-'employee')$q$,'P0001');
select set_config('sc.key',public.team_invitation(md5('a')::uuid,'create',current_setting('sc.details')::jsonb)->>'token',true);
select pg_temp.denied($q$select public.team_invitation(md5('a')::uuid,'create',current_setting('sc.details')::jsonb)$q$,'P0001');
select pg_temp.check_true(not (public.team_invitation(md5('a')::uuid,'list')::text like '%'||current_setting('sc.key')||'%'),'no token in list');
select public.team_invitation(md5('a')::uuid,'revoke', public.team_invitation(md5('a')::uuid,'list')->'invites'->0);
select set_config('sc.revoked',encode(sha256(convert_to(current_setting('sc.key'),'UTF8')),'hex'),true);
select set_config('sc.hash',encode(sha256(convert_to(public.team_invitation(md5('a')::uuid,'create',current_setting('sc.details')::jsonb)->>'token','UTF8')),'hex'),true);
reset role;
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.revoked'),'person@example.org') is null,'revoked');
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.hash'),'person@example.org')='test2','resolve');
select pg_temp.check_true(public.reserve_access_delivery(md5('a')::uuid,md5('owner1')::uuid,null,current_setting('sc.hash'))='person@example.org','team delivery');
select pg_temp.check_true(public.reserve_access_delivery(md5('a')::uuid,md5('owner1')::uuid,null,current_setting('sc.hash')) is null,'only once');
select pg_temp.check_true(jsonb_array_length(public.team_invitation(md5('a')::uuid,'list')->'history')=2,'two invitations');
savepoint expired_team;
update private.team_invitations set expires_at=now()-interval '1 minute' where digest=current_setting('sc.hash');
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.hash'),'person@example.org') is null,'team expiry');
rollback to expired_team;
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.hash'),'other@example.org') is null,'email mismatch');
select set_config('request.jwt.claim.sub','',true);
update private.team_invitations set expires_at=now()-interval '1 hour' where digest=current_setting('sc.hash');
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.hash'),'person@example.org') is null,'expired');
update private.team_invitations set expires_at=now()+interval '1 hour' where digest=current_setting('sc.hash');
create function pg_temp.accept(invite text,person text) returns void language plpgsql as $$
begin
 -- Supabase Auth writes the application metadata after user and profile creation.
 insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(md5(person)::uuid,'test2@crm.sc.local',
 '{"provider":"email"}',jsonb_build_object('username','test2','sc_apply_invite',true));
 if invite is not null then
   update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('sc_invite_digest',invite)
     where id=md5(person)::uuid;
 end if;
 set constraints auth.sc_finish_staff_invite immediate;
 set constraints auth.sc_finish_staff_invite deferred;
end $$;
select pg_temp.denied($q$select pg_temp.accept(null,'unsigned')$q$,'P0002');
select pg_temp.denied($q$select pg_temp.accept(current_setting('sc.revoked'),'bad')$q$,'P0002');
update public.employees set pending_role='viewer' where pending_username='test2';
select pg_temp.denied($q$select pg_temp.accept(current_setting('sc.hash'),'bad')$q$,'P0001');
select pg_temp.check_true(not exists(select from auth.users where id=md5('bad')::uuid),'atomic rollback');
update public.employees set pending_role='commercial' where pending_username='test2';
select pg_temp.accept(current_setting('sc.hash'),'created');
select pg_temp.check_true(exists(select from public.employees e join public.memberships m on m.user_id=e.profile_id
 and m.organization_id=e.organization_id where e.pending_username is null and m.user_id=md5('created')::uuid and m.active
 and m.role='commercial' and m.organization_id=md5('a')::uuid),'employee linked');
select pg_temp.check_true(public.resolve_staff_invite(current_setting('sc.hash'),'person@example.org') is null,'single use');
select pg_temp.check_true(not exists(select from private.sc_operators where user_id=md5('created')::uuid),'no admin');
rollback;

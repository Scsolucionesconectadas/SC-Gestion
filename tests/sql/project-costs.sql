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
insert into public.projects(organization_id,name,currency) values(md5('a')::uuid,'Proyecto en pesos','ARS');
insert into public.project_milestones(project_id,organization_id,title)
  select id,organization_id,'Hito' from public.projects;
insert into public.project_time_entries(project_id,organization_id,milestone_id,hours,work_date)
  select project_id,organization_id,id,1.25,'2026-03-04' from public.project_milestones;
select public.review_project_time(md5('a')::uuid,id,0,'approve') from public.project_time_entries;
insert into public.project_hour_rates(organization_id,user_id,currency,valid_from,hourly_cost) values
  (md5('a')::uuid,auth.uid(),'USD','2026-01-01',10),(md5('a')::uuid,auth.uid(),'ARS','2026-04-01',700);
select pg_temp.check_true(not exists(select 1 from public.project_time_costs),'no future or other currency');
insert into public.project_hour_rates(organization_id,user_id,currency,valid_from,hourly_cost) values
  (md5('a')::uuid,auth.uid(),'ARS','2026-01-01',400.01);
select pg_temp.check_true((select amount=500.01 from public.project_time_costs),'round prior approval');
insert into public.project_hour_rates(organization_id,user_id,currency,valid_from,hourly_cost) values
  (md5('a')::uuid,auth.uid(),'ARS','2026-03-01',500);
select pg_temp.check_true((select amount=500.01 from public.project_time_costs),'cannot reprice a closed entry');
insert into public.project_time_entries(project_id,organization_id,milestone_id,hours,work_date)
  select project_id,organization_id,id,2,'2026-03-05' from public.project_milestones;
select pg_temp.check_true((select count(*)=1 from public.project_time_costs),'pending excluded');
select public.review_project_time(md5('a')::uuid,id,0,'approve') from public.project_time_entries where review_state='pending';
select pg_temp.check_true((select sum(amount)=1500.01 from public.project_time_costs),'latest applicable rate');
select pg_temp.denied($q$insert into public.project_hour_rates(organization_id,user_id,currency,valid_from,hourly_cost)
 values(md5('a')::uuid,md5('owner2')::uuid,'ARS','2026-01-01',500)$q$,'42501');
select pg_temp.denied($q$insert into public.project_hour_rates(organization_id,user_id,currency,valid_from,hourly_cost)
 values(md5('a')::uuid,auth.uid(),'ARS','2026-01-01',500)$q$,'23505');
select pg_temp.denied('update public.project_time_costs set amount=1','42501');
select pg_temp.denied('delete from public.project_hour_rates','42501');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true(not exists(select 1 from public.project_hour_rates),'rates hidden');
select pg_temp.check_true(not exists(select 1 from public.project_time_costs),'costs hidden');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select 1 from public.project_time_costs),'isolated costs');
select pg_temp.check_true(not exists(select 1 from public.project_hour_rates),'isolated rates');
rollback;

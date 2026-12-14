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
insert into public.staff_catalog(organization_id,kind,label,weekdays,start_time,end_time)
  values(md5('a')::uuid,'schedule','Mañana','{2,2,1}','08:00','13:00');
select pg_temp.check_true((select weekdays='{1,2}' from public.staff_catalog),'weekdays normalized');
select pg_temp.denied($q$insert into public.staff_catalog(organization_id,kind,label,weekdays,start_time,end_time)
  values(md5('a')::uuid,'schedule','Tarde','{1}','13:00','09:00')$q$,'23514');
select pg_temp.denied($q$insert into public.staff_catalog(organization_id,kind,label,weekdays,start_time,end_time)
  values(md5('a')::uuid,'schedule','Otra','{0}','10:00','11:00')$q$,'23514');
select pg_temp.denied($q$insert into public.staff_catalog(organization_id,kind,label)
  values(md5('a')::uuid,'schedule','Sin días')$q$,'23514');
select set_config('sc.shift',(select id::text from public.staff_catalog where kind='schedule'),true);
insert into public.staff_catalog(organization_id,kind,label) values(md5('a')::uuid,'department','Ventas');
insert into public.employees(organization_id,full_name,job_title,department_id,schedule_id)
  select organization_id,'Prueba A','Asistente',id,current_setting('sc.shift')::uuid from public.staff_catalog where kind='department';
select pg_temp.check_true((select department='Ventas' from public.employees),'department from catalog');
select pg_temp.denied($q$update public.employees set schedule_id=department_id$q$,'23514');
select pg_temp.denied($q$update public.employees set department_id=schedule_id$q$,'23514');
update public.staff_catalog set active=false where kind='schedule';
update public.employees set job_title='Líder';
update public.employees set full_name='Prueba Uno';
select pg_temp.check_true((select count(*)=2 from public.staff_history),'history skips identity');
select pg_temp.check_true((select before_state->>'job_title'='Asistente' and after_state->>'job_title'='Líder'
  and changed_by=auth.uid() and not after_state?'photo_path' from public.staff_history where before_state is not null),'tracked');
select pg_temp.denied('delete from public.staff_history','42501');
update public.employees set schedule_id=null;
select pg_temp.denied($q$update public.employees set schedule_id=current_setting('sc.shift')::uuid$q$,'23514');
update public.staff_catalog set active=true where kind='schedule';
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.staff_history),'hidden from viewer');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.staff_history),'hidden from other owner');
select pg_temp.denied($q$insert into public.employees(organization_id,full_name,department,job_title,schedule_id)
  values(md5('b')::uuid,'Prueba B','Ventas','Líder',current_setting('sc.shift')::uuid)$q$,'23514');
rollback;

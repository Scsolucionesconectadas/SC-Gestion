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
insert into public.clients(organization_id,business_name) values(md5('a')::uuid,'Cliente de prueba');
insert into public.service_contracts(organization_id,client_id,responsible_id,service,fee,currency,interval_months,starts_on,hours_included,ends_on)
  select organization_id,id,auth.uid(),'Soporte',1250.25,'ARS',1,'2028-01-31',10,'2028-03-31' from public.clients;
select set_config('sc.contract',(select id::text from public.service_contracts),true);
insert into public.projects(organization_id,client_id,name) select organization_id,id,'Proyecto' from public.clients;
insert into public.project_milestones(project_id,organization_id,title) select id,organization_id,'Soporte' from public.projects;
insert into public.support_tickets(organization_id,client_id,project_id,contract_id,subject,description,assigned_to,priority,target_on)
  select organization_id,client_id,id,current_setting('sc.contract')::uuid,'Consulta','Validar acceso',auth.uid(),'normal','2028-02-05' from public.projects;
select set_config('sc.ticket',(select id::text from public.support_tickets),true);
select pg_temp.denied($q$update public.support_tickets set assigned_to=md5('owner2')::uuid$q$,'23514');
select pg_temp.denied($q$update public.support_tickets set status='resolved'$q$,'42501');
select public.add_support_message(organization_id,id,1,'note','Asignación revisada') from public.support_tickets;
select pg_temp.check_true((select first_response_at is null from public.support_tickets),'note is not a reply');
select pg_temp.denied($q$select public.add_support_message(organization_id,id,1,'waiting','Vencido') from public.support_tickets$q$,'40001');
select public.add_support_message(organization_id,id,2,'waiting','Se pidió detalle') from public.support_tickets;
select pg_temp.check_true((select status='waiting' and first_response_at is not null from public.support_tickets),'first answer');
select public.add_support_message(organization_id,id,3,'customer','Respuesta recibida') from public.support_tickets;
select pg_temp.check_true((select status='working' from public.support_tickets),'back in progress');
select set_config('sc.inv',public.prepare_service_period(organization_id,id,starts_on)::text,true) from public.service_contracts;
select pg_temp.check_true(not exists(select 1 from public.support_usage),'draft does not count');
select public.issue_service_period(md5('a')::uuid,current_setting('sc.inv')::uuid);
insert into public.project_time_entries(organization_id,project_id,milestone_id,ticket_id,work_date,hours)
 select organization_id,project_id,id,current_setting('sc.ticket')::uuid,'2028-02-01',11.5 from public.project_milestones;
select pg_temp.check_true((select used_hours=0 from public.support_usage),'pending excluded');
select public.review_project_time(organization_id,id,0,'approve') from public.project_time_entries;
select pg_temp.check_true((select used_hours=11.5 and hours_included=10 from public.support_usage),'approved hours and excess');
select public.add_support_message(organization_id,id,4,'resolve','Solucionado') from public.support_tickets;
select pg_temp.denied($q$select public.add_support_message(organization_id,id,5,'resolve','Nuevamente') from public.support_tickets$q$,'23514');
select public.add_support_message(organization_id,id,5,'reopen','Revisión') from public.support_tickets;
select pg_temp.check_true((select status='working' and resolved_at is null from public.support_tickets),'reopened');
select pg_temp.check_true((select count(*)=5 from public.support_messages),'history');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select 1 from public.support_messages) and not exists(select 1 from public.support_usage)
  and not exists(select 1 from public.support_tickets),'isolation');
select pg_temp.denied($q$select public.add_support_message(md5('a')::uuid,current_setting('sc.ticket')::uuid,6,'note','Otra empresa')$q$,'42501');
rollback;

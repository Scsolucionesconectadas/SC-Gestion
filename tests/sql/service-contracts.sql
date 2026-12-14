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
select pg_temp.denied($q$update public.service_contracts set next_on='2029-01-01'$q$,'42501');
select pg_temp.denied($q$update public.service_contracts set responsible_id=md5('owner2')::uuid$q$,'23514');
update public.service_contracts set active=false;
select pg_temp.denied($q$select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-01-31')$q$,'23514');
update public.service_contracts set active=true;
select set_config('sc.invoice', public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-01-31')::text,true);
select pg_temp.check_true((select public.prepare_service_period(organization_id,id,'2028-01-31')=current_setting('sc.invoice')::uuid from public.service_contracts),'same invoice');
select pg_temp.check_true((select count(*)=1 and sum(total)=1250.25 and bool_and(status='draft' and not is_fiscal) from public.invoices),'one draft');
select pg_temp.check_true((select count(*)=1 and sum(subtotal)=1250.25 from public.invoice_items),'one item');
select pg_temp.check_true((select next_on='2028-02-29' and period_no=1 from public.service_contracts),'leap year');
select pg_temp.denied($q$select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-02-29')$q$,'23514');
select public.issue_service_period(md5('a')::uuid,current_setting('sc.invoice')::uuid);
select pg_temp.check_true((select status='issued' and due_date-issue_date=10 from public.invoices),'issued once');
select pg_temp.denied($q$select public.issue_service_period(md5('a')::uuid,current_setting('sc.invoice')::uuid)$q$,'40001');
select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-02-29');
select pg_temp.check_true((select next_on='2028-03-31' from public.service_contracts),'restore original anchor');
select public.issue_service_period(organization_id,id) from public.invoices where status='draft';
select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-03-31');
select pg_temp.check_true((select max(ends_on)='2028-03-31' from public.service_periods),'contract boundary');
select public.issue_service_period(organization_id,id) from public.invoices where status='draft';
select pg_temp.denied($q$select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-04-30')$q$,'23514');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select public.prepare_service_period(md5('a')::uuid,current_setting('sc.contract')::uuid,'2028-01-31')$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select 1 from public.service_contracts) and not exists(select 1 from public.service_periods),'company boundary');
select pg_temp.denied($q$select public.prepare_service_period(md5('b')::uuid,current_setting('sc.contract')::uuid,'2028-01-31')$q$,'42501');
rollback;

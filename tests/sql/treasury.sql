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

insert into public.operating_expenses(organization_id,supplier,description,amount,currency,due_on)
values(md5('a')::uuid,'Proveedor','Prueba',200,'ARS',current_date);
select pg_temp.denied('update public.operating_expenses set amount=100','42501');
select pg_temp.denied('update public.operating_expenses set paid_on=current_date+1','23514');
update public.operating_expenses set paid_on=current_date-1;
update public.operating_expenses set voided=true;
select pg_temp.check_true((select not voided and resolved_by=auth.uid() from public.operating_expenses),'terminal and stamped');
select pg_temp.denied('delete from public.operating_expenses','42501');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.operating_expenses),'other organization');
select pg_temp.denied($q$insert into public.operating_expenses(organization_id,supplier,description,amount,currency,due_on)
values(md5('a')::uuid,'Proveedor','Otro',200,'ARS',current_date)$q$,'42501');
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.check_true((select count(*)=0 from public.operating_expenses),'reader');
set local role anon;
select pg_temp.denied('select * from public.operating_expenses','42501');
rollback;

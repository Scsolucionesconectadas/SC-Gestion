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
update public.industry_profiles set margin_goal=22,renewal_notice=0,usage_notice=90;
select pg_temp.check_true((select count(*)=1 from public.industry_history where preferences @> '{"margin_goal":22,"renewal_notice":0,"usage_notice":90}'),'company preferences');
select pg_temp.denied($q$update public.industry_profiles set margin_goal=101$q$,'23514');
insert into public.invoices(id,organization_id,internal_number,document_type,status,total,subtotal)
 select md5(kind)::uuid,md5('a')::uuid,kind,kind,'issued',amount,amount from (values
 ('invoice',100.39),('receipt',100),('quote',250),('debit_note',20),('credit_note',3)) as cases(kind,amount);
create function pg_temp.collect(req text,kind text,amount numeric,ref text) returns void language sql as $$
  select public.register_invoice_payment(md5(req)::uuid,md5('a')::uuid,md5(kind)::uuid,amount,'2026-12-14 10:00:00+00','transfer',ref,null);
$$;
select pg_temp.collect('p1','invoice',40.19,'Transfer-01');
select pg_temp.collect('p1','invoice',40.19,'Transfer-01');
select pg_temp.denied($q$select pg_temp.collect('p2','invoice',40.19,' transfer-01 ')$q$,'23505');
select pg_temp.denied($q$select pg_temp.collect('p1','invoice',40.20,'Otro')$q$,'23505');
select pg_temp.denied($q$select pg_temp.collect('p2','invoice',60.21,null)$q$,'23514');
select pg_temp.denied($q$select pg_temp.collect('p2','quote',1,null)$q$,'23514');
select pg_temp.denied($q$select pg_temp.collect('p2','credit_note',1,null)$q$,'23514');
select pg_temp.denied($q$select pg_temp.collect('p2','receipt',1,null)$q$,'23514');
select pg_temp.check_true((select issued_documents=3 and issued_total=117.39 and paid_total=40.19 and pending_total=80.20 from public.billing_summary),'credits net, partial payment and open balances');
select pg_temp.collect('p3','invoice',60.20,null);
select pg_temp.check_true((select paid_total=100.39 and pending_total=20 from public.billing_summary),'balance after closing invoice');
select set_config('request.jwt.claim.sub',md5('owner2')::uuid::text,true);
select pg_temp.check_true(not exists(select from public.billing_summary),'isolated');
select pg_temp.denied($q$select pg_temp.collect('p4','debit_note',1,null)$q$,'P0002');
rollback;

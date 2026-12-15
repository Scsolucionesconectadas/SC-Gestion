-- Isolated fixtures. Never contact a payment processor.
begin;
create function pg_temp.verify(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed %',message; end if; end $$;
create function pg_temp.refused(command text, expected text) returns void language plpgsql as $$
begin execute command; raise exception 'Expected %',expected;
exception when others then if sqlstate<>expected then raise; end if;
end $$;
insert into auth.users(id,email) values(md5('operator')::uuid,'operator@example.invalid'),
 (md5('client')::uuid,'client@example.invalid'),(md5('second')::uuid,'op2@example.invalid');
insert into public.organizations(id,name,slug) values
 (md5('sc')::uuid,'SC','sc-home'),(md5('shop')::uuid,'Tienda','tienda-sur'),(md5('biz')::uuid,'Estudio','estudio-norte');
insert into public.memberships(organization_id,user_id,role) values
 (md5('sc')::uuid,md5('operator')::uuid,'owner'),(md5('sc')::uuid,md5('second')::uuid,'owner'),
 (md5('shop')::uuid,md5('client')::uuid,'owner'),(md5('shop')::uuid,md5('second')::uuid,'viewer'),
 (md5('biz')::uuid,md5('client')::uuid,'owner');
insert into private.sc_operators(user_id,home_id) values(md5('operator')::uuid,md5('sc')::uuid);
update public.industry_profiles set sectors=array['wine'],modules=array['stock'] where organization_id=md5('shop')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('operator')::uuid::text,true);
create function pg_temp.sim(rev integer, rid text, d date, op text, p jsonb default '{}') returns integer
language sql as $$select public.sc_saas_apply(md5('shop')::uuid,rev,md5(rid)::uuid,d,op,p)$$;
select pg_temp.refused($q$select * from private.sc_saas_events$q$,'42501');
select pg_temp.refused($q$select public.sc_saas_apply(md5('sc')::uuid,0,gen_random_uuid(),current_date,'trial','{}')$q$,'42501');
select pg_temp.refused($q$select pg_temp.sim(0,'x','2026-01-18','trial','{"currency":"ARS","fee":3000,"seats":1,"plan":"retail","days":14}')$q$,'23514');
select pg_temp.refused($q$select pg_temp.sim(0,'x','2026-01-18','trial','{"currency":"ARS","fee":3000,"seats":5,"plan":"base","days":14}')$q$,'23514');
select pg_temp.refused($q$select pg_temp.sim(0,'x','2026-01-18','trial','{"currency":"ARS","fee":-1,"seats":5,"plan":"retail","days":14}')$q$,'23514');
select pg_temp.sim(0,'1','2026-01-18','trial','{"currency":"ARS","fee":3000,"seats":2,"plan":"retail","days":14}');
select pg_temp.refused($q$select pg_temp.sim(1,'x','2026-01-31','activate','{"confirm":true,"fee":2999,"currency":"ARS"}')$q$,'23514');
select pg_temp.refused($q$select pg_temp.sim(1,'x','2026-01-31','activate','{"confirm":false,"fee":3000,"currency":"ARS"}')$q$,'23514');
select pg_temp.sim(1,'2','2026-01-31','activate','{"confirm":true,"fee":3000,"currency":"ARS"}');
select pg_temp.verify(pg_temp.sim(1,'2','2026-01-31','activate','{"confirm":true,"fee":3000,"currency":"ARS"}')=2,'safe retry');
select pg_temp.refused($q$select pg_temp.sim(1,'2','2026-01-31','cancel','{"confirm":true}')$q$,'40001');
select pg_temp.refused($q$select pg_temp.sim(1,'x','2026-01-31','activate','{"confirm":true,"fee":3000,"currency":"ARS"}')$q$,'40001');
select pg_temp.refused($q$select pg_temp.sim(2,'x','2026-02-27','renew','{"confirm":true,"fee":3000,"currency":"ARS"}')$q$,'23514');
select pg_temp.verify(public.sc_saas_summary('2026-01-30')#>>'{0,terms,state}'='trial','historical snapshot');
select pg_temp.verify(public.sc_saas_summary('2026-01-31')#>>'{0,terms,due}'='2026-02-28','short month');
select pg_temp.sim(2,'3','2026-02-28','renew','{"confirm":true,"fee":3000,"currency":"ARS"}');
select pg_temp.sim(3,'4','2026-03-31','fail');
select pg_temp.verify(public.sc_saas_summary('2026-03-31')#>>'{0,terms,state}'='late','arrears');
select pg_temp.verify(public.sc_saas_summary('2026-03-31')#>>'{0,collected}'='0','failed renewal not collected');
select pg_temp.sim(4,'5','2026-03-31','retry','{"confirm":true,"fee":3000,"currency":"ARS"}');
select pg_temp.sim(5,'6','2026-03-31','support','{"minutes":45,"hourly":1000}');
select pg_temp.verify((r->>'collected')::numeric=3000 and (r->>'cost')::numeric=750 and
  (r->>'starting')::boolean and (r->>'continuous')::boolean and r#>>'{terms,due}'='2026-04-30','March ledger')
 from (select public.sc_saas_summary('2026-03-31')->0 r) s;
select pg_temp.refused($q$select pg_temp.sim(6,'x','2026-03-22','cancel','{"confirm":true}')$q$,'40001');
select pg_temp.refused($q$select pg_temp.sim(6,'x','2026-04-01','cancel')$q$,'23514');
select pg_temp.sim(6,'7','2026-04-01','cancel','{"confirm":true}');
select pg_temp.verify(jsonb_array_length(public.sc_saas_history(md5('shop')::uuid,100))=7,'export after cancellation');
select pg_temp.verify(jsonb_array_length(public.sc_saas_history(md5('biz')::uuid,100))=0,'separate account');
select pg_temp.verify(exists(select from jsonb_array_elements(public.sc_accounts()) a where a->>'id'=md5('shop')::uuid::text and a->>'status'='active' and a->>'plan'='pilot' and a->'modules'='["stock"]'),'business still active');
select pg_temp.refused($q$select pg_temp.sim(7,'x','2026-04-01','retry')$q$,'23514');
select set_config('request.jwt.claim.sub',md5('second')::uuid::text,true);
select pg_temp.refused($q$select public.sc_saas_summary('2026-03-31')$q$,'42501');
select pg_temp.refused($q$select public.sc_saas_history(md5('shop')::uuid,100)$q$,'42501');
select pg_temp.refused($q$select pg_temp.sim(7,'x','2026-04-01','trial')$q$,'42501');
set local role anon;
select pg_temp.refused($q$select public.sc_saas_summary('2026-03-31')$q$,'42501');
rollback;

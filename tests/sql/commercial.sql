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

insert into public.prospects(id,organization_id,business_name,created_by) values
  (md5('deal')::uuid,md5('a')::uuid,'Actividad comercial',md5('owner1')::uuid),
  (md5('other')::uuid,md5('b')::uuid,'Empresa B',md5('owner2')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('reader')::uuid::text,true);
select pg_temp.denied($q$select public.record_crm_activity(md5('a')::uuid,md5('deal')::uuid,'Nota','No autorizado',now())$q$,'42501');
select set_config('request.jwt.claim.sub',md5('owner1')::uuid::text,true);
select pg_temp.denied($q$select public.record_crm_activity(md5('a')::uuid,md5('other')::uuid,'Nota','Otra empresa',now())$q$,'42501');
select pg_temp.denied($q$select public.save_pipeline_view(md5('a')::uuid,'Inválida','{"layout":"arbitrary"}')$q$,'22023');
select public.save_pipeline_view(md5('a')::uuid,'Lista de trabajo','{"layout":"list","owner":""}');
select public.save_pipeline_view(md5('a')::uuid,'Vista clásica','{"outcome":"active"}');
select pg_temp.check_true((select count(*)=2 from public.pipeline_saved_views where organization_id=md5('a')::uuid),'layouts');
select public.record_crm_activity(md5('a')::uuid,md5('deal')::uuid,'Llamada','Contactado',now(),'Enviar alcance',current_date+1);
select pg_temp.check_true(exists(select from public.prospects where id=md5('deal')::uuid and next_followup=current_date+1 and next_action='Enviar alcance'),'schedule');
select pg_temp.denied($q$select public.record_crm_activity(md5('a')::uuid,md5('deal')::uuid,'Nota','Error',now(),'Otro',current_date,true)$q$,'22023');
select pg_temp.check_true((select count(*)=1 from public.interactions where prospect_id=md5('deal')::uuid and user_id=md5('owner1')::uuid),'isolation');
select public.record_crm_activity(md5('a')::uuid,md5('deal')::uuid,'Nota','Contactado',now(),null,null,true);
select pg_temp.check_true(exists(select from public.prospects where id=md5('deal')::uuid and next_followup is null and next_action is null),'finish');
rollback;

-- Run with psql -v ON_ERROR_STOP=1 against a disposable migrated database.
begin;
create function pg_temp.qa_id(n int) returns uuid language sql immutable as
$$select md5('sc-execution-fixture-' || n)::uuid$$;
create function pg_temp.ok(value boolean, description text) returns void language plpgsql as $$
begin
  if value is distinct from true then raise exception 'Falló: %',description; end if;
end $$;

insert into auth.users(id,email) values
  (pg_temp.qa_id(1),'owner-exec@example.invalid'),(pg_temp.qa_id(2),'other-exec@example.invalid'),
  (pg_temp.qa_id(3),'reader-exec@example.invalid');
insert into public.organizations(id,name,slug) values
  (pg_temp.qa_id(10),'Empresa de prueba A','qa-exec-a'),(pg_temp.qa_id(11),'Empresa de prueba B','qa-exec-b');
insert into public.memberships(organization_id,user_id,role,permission_overrides) values
  (pg_temp.qa_id(10),pg_temp.qa_id(1),'owner','{}'),(pg_temp.qa_id(11),pg_temp.qa_id(2),'owner','{}'),
  (pg_temp.qa_id(10),pg_temp.qa_id(3),'viewer','{"projects.view":true,"projects.write":false,"tasks.write":false}');
insert into public.prospects(id,organization_id,business_name) values(pg_temp.qa_id(20),pg_temp.qa_id(10),'Cliente QA');
insert into public.proposals(id,organization_id,prospect_id,title,document_code,status,amount,version)
values(pg_temp.qa_id(21),pg_temp.qa_id(10),pg_temp.qa_id(20),'Servicio QA','QA-EXEC','aceptada',100,2);
insert into public.proposal_versions(organization_id,proposal_id,version,snapshot) values
  (pg_temp.qa_id(10),pg_temp.qa_id(21),1,'{"sections":[{"title":"Vieja","items":[{"unit":"hora","quantity":100}]}]}'),
  (pg_temp.qa_id(10),pg_temp.qa_id(21),2,'{"sections":[{"title":"Implementación","items":[{"unit":"hora","quantity":3.5},{"unit":"licencia","quantity":20}]},{"title":"Entrega","items":[]}]}');
insert into public.projects(id,organization_id,name) values(pg_temp.qa_id(31),pg_temp.qa_id(11),'Proyecto B');
insert into public.tasks(id,organization_id,project_id,title) values(pg_temp.qa_id(32),pg_temp.qa_id(11),pg_temp.qa_id(31),'Tarea B');
insert into public.project_milestones(project_id,organization_id,title) values(pg_temp.qa_id(31),pg_temp.qa_id(11),'Hito B');

set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.qa_id(1)::text,true);
do $$
declare
  conversion jsonb;
  project uuid;
  stage uuid;
begin
  conversion := public.convert_accepted_proposal(pg_temp.qa_id(21),'{"create_project":true,"tasks":[{"title":"Trabajar","priority":"media"}]}');
  project := (conversion->>'project_id')::uuid;
  select id into strict stage from public.project_milestones where project_id=project and source_position=1;
  perform pg_temp.ok((select count(*)=2 and sum(sold_hours)=3.5 and min(source_version)=2 from public.project_milestones),
    'etapas y horas de la versión aceptada, limitadas a la empresa visible');
  conversion := public.convert_accepted_proposal(pg_temp.qa_id(21),'{"create_project":true}');
  perform pg_temp.ok((conversion->>'already_converted')::boolean and (select count(*)=2 from public.project_milestones),
    'reintentar la conversión conserva las dos etapas');
  perform pg_temp.ok((select count(*)=1 from public.notifications where dedupe_key like 'task-assigned:%' and organization_id=pg_temp.qa_id(10)),
    'una notificación de asignación para la tarea');
  begin
    update public.project_milestones set sold_hours=18 where id=stage;
    raise exception 'Se alteraron las horas vendidas';
  exception when insufficient_privilege then null; end;
  begin
    update public.project_milestones set responsible_id=pg_temp.qa_id(2) where id=stage;
    raise exception 'Se asignó un responsable externo';
  exception when check_violation then null; end;
  begin
    insert into public.project_time_entries(organization_id,project_id,milestone_id,task_id,work_date,hours)
      values(pg_temp.qa_id(10),project,stage,pg_temp.qa_id(32),current_date,1);
    raise exception 'Se vinculó una tarea externa';
  exception when foreign_key_violation then null; end;
  insert into public.project_time_entries(organization_id,project_id,milestone_id,task_id,work_date,hours)
    values(pg_temp.qa_id(10),project,stage,(select id from public.tasks where project_id=project limit 1),current_date,5.25);
  perform pg_temp.ok((select s.sold_hours-e.hours=-1.75 and e.user_id=auth.uid() and e.task_id is not null
    from public.project_milestones s join public.project_time_entries e on e.milestone_id=s.id where s.id=stage),'desvío real con tarea y autor');
  update public.project_milestones set due_date=current_date,responsible_id=auth.uid(),accepted_at=now() where id=stage;
  perform pg_temp.ok((select accepted_by=auth.uid() from public.project_milestones where id=stage),'autor de aceptación del servidor');
  update public.project_milestones set due_date=current_date+1 where id=stage;
  perform pg_temp.ok(not found,'hito aceptado cerrado');
end $$;
select set_config('request.jwt.claim.sub',pg_temp.qa_id(2)::text,true);
do $$
begin
  begin
    perform public.convert_accepted_proposal(pg_temp.qa_id(21),'{"create_project":true}');
    raise exception 'Se consultó una conversión ajena';
  exception when insufficient_privilege then null; end;
end $$;
select pg_temp.ok((select count(*)=1 and bool_and(title='Hito B') from public.project_milestones)
  and (select count(*)=0 from public.project_time_entries),'aislamiento de la segunda empresa');
select set_config('request.jwt.claim.sub',pg_temp.qa_id(3)::text,true);
do $$
begin
  perform pg_temp.ok((select count(*)=1 from public.project_time_entries),'consulta por el lector autorizado');
  begin
    insert into public.project_time_entries(organization_id,project_id,milestone_id,work_date,hours)
      select organization_id,project_id,id,current_date,1 from public.project_milestones limit 1;
    raise exception 'El lector cargó horas';
  exception when insufficient_privilege then null; end;
end $$;
do $$
declare item uuid;
begin
  select id into strict item from public.project_time_entries;
  begin
    perform public.review_project_time(pg_temp.qa_id(10),item,0,'approve');
    raise exception 'El lector aprobó horas';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',pg_temp.qa_id(1)::text,true);
  begin
    update public.project_time_entries set review_state='approved' where id=item;
    raise exception 'Se editó el estado sin pasar por la revisión';
  exception when insufficient_privilege then null; end;
  begin
    perform public.review_project_time(pg_temp.qa_id(10),item,0,'return',' ');
    raise exception 'Devolución sin motivo';
  exception when check_violation then null; end;
  perform public.review_project_time(pg_temp.qa_id(10),item,0,'return','Corregir pausa');
  perform set_config('request.jwt.claim.sub',pg_temp.qa_id(2)::text,true);
  begin
    perform public.review_project_time(pg_temp.qa_id(10),item,1,'resubmit',null,3,current_date,'Otro');
    raise exception 'Otra empresa corrigió el parte';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',pg_temp.qa_id(1)::text,true);
  perform public.review_project_time(pg_temp.qa_id(10),item,1,'resubmit',null,4,current_date,'Ajustado');
  begin
    perform public.review_project_time(pg_temp.qa_id(10),item,0,'approve');
    raise exception 'Se aceptó una revisión vieja';
  exception when serialization_failure then null; end;
  perform public.review_project_time(pg_temp.qa_id(10),item,2,'approve');
  begin
    perform public.review_project_time(pg_temp.qa_id(10),item,3,'return','Otra vez');
    raise exception 'Se reabrió un parte aprobado';
  exception when serialization_failure then null; end;
  perform pg_temp.ok((select review_state='approved' and hours=4 and jsonb_array_length(review_history)=3
    and (review_history->1->>'hours')::numeric=5.25 and review_history->2->>'actor'=auth.uid()::text
    from public.project_time_entries where id=item),'historial y autor de la revisión');
end $$;
rollback;

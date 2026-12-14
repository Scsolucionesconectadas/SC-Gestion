-- Keep all existing saved filters and allow a bounded display mode.
create or replace function public.save_pipeline_view(
  p_organization_id uuid,
  p_name text,
  p_filters jsonb,
  p_is_default boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_view public.pipeline_saved_views%rowtype;
  normalized_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  allowed_keys text[] := array[
    'search', 'owner', 'sector', 'followup', 'probability', 'currency',
    'outcome', 'limit', 'hide_empty', 'layout'
  ];
begin
  if (select auth.uid()) is null then
    raise exception 'Necesitas iniciar sesion para guardar una vista.' using errcode = '42501';
  end if;
  if not private.has_org_permission(p_organization_id, 'crm.view') then
    raise exception 'No tenes acceso al pipeline de esta empresa.' using errcode = '42501';
  end if;
  if char_length(normalized_name) not between 2 and 60 then
    raise exception 'El nombre de la vista debe tener entre 2 y 60 caracteres.' using errcode = '22023';
  end if;
  if p_filters is null or jsonb_typeof(p_filters) <> 'object' then
    raise exception 'Los filtros de la vista no son validos.' using errcode = '22023';
  end if;
  if p_filters ? 'layout' and coalesce(p_filters->>'layout','') not in ('board','list','forecast') then
    raise exception 'Formato de vista desconocido.' using errcode = '22023';
  end if;
  if p_filters - allowed_keys <> '{}'::jsonb or octet_length(p_filters::text) > 10000 then
    raise exception 'La vista contiene filtros no permitidos.' using errcode = '22023';
  end if;

  if p_is_default then
    update public.pipeline_saved_views
    set is_default = false
    where organization_id = p_organization_id
      and user_id = (select auth.uid())
      and is_default;
  end if;

  insert into public.pipeline_saved_views(
    organization_id, user_id, name, filters, is_default
  ) values (
    p_organization_id, (select auth.uid()), normalized_name, p_filters, coalesce(p_is_default, false)
  )
  on conflict (organization_id, user_id, name)
  do update set
    filters = excluded.filters,
    is_default = excluded.is_default,
    updated_at = now()
  returning * into saved_view;

  return jsonb_build_object(
    'id', saved_view.id,
    'name', saved_view.name,
    'is_default', saved_view.is_default
  );
end;
$$;

revoke all on function public.save_pipeline_view(uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.save_pipeline_view(uuid, text, jsonb, boolean) to authenticated;

-- The caller's grants and RLS apply to both writes. No partial success if the schedule cannot be updated.
create function public.record_crm_activity(
  org uuid, lead uuid, channel text, outcome text, occurred timestamptz,
  next_action_text text default null, due date default null, finish boolean default false
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
  actor uuid:=auth.uid();
  step_text text:=nullif(btrim(next_action_text),'');
  entry_id uuid;
begin
  if actor is null or not private.has_org_permission(org,'crm.view') or not private.has_org_permission(org,'crm.write') then
    raise exception 'crm_access_required' using errcode='42501';
  end if;
  if nullif(btrim(outcome),'') is null or char_length(outcome)>4000 or char_length(step_text)>500 or
     occurred is null or not isfinite(occurred) or (due is not null and not isfinite(due)) or
     (finish and (step_text is not null or due is not null)) then
    raise exception 'invalid_activity' using errcode='22023';
  end if;
  perform 1 from public.prospects p where p.id=lead and p.organization_id=org for update;
  if not found then raise exception 'crm_access_required' using errcode='42501'; end if;
  insert into public.interactions(organization_id,prospect_id,user_id,type,result,next_step,next_date,happened_at)
    values(org,lead,actor,channel,btrim(outcome),step_text,due,occurred) returning id into entry_id;
  if finish or due is not null or step_text is not null then
    update public.prospects p set
      next_action=case when finish then null else coalesce(step_text,p.next_action) end,
      next_followup=case when finish then null else coalesce(due,p.next_followup) end
    where p.id=lead and p.organization_id=org;
    if not found then raise exception 'crm_access_required' using errcode='42501'; end if;
  end if;
  return entry_id;
end $$;
revoke all on function public.record_crm_activity(uuid,uuid,text,text,timestamptz,text,date,boolean) from public,anon;
grant execute on function public.record_crm_activity(uuid,uuid,text,text,timestamptz,text,date,boolean) to authenticated;

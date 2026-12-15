-- File decisions only. No financial or personnel state is changed.
alter table public.record_notes
  add column file_kind text check(file_kind in ('receipt','contract','certificate','other')),
  add column keep_until date,
  add column review_state text check(review_state in ('pending','approved','rejected')),
  add column reviewed_by uuid references public.profiles(id) on delete set null,
  add column reviewed_at timestamptz,
  add column revoked_by uuid references public.profiles(id) on delete set null,
  add column revoked_at timestamptz;
grant insert(file_kind) on public.record_notes to authenticated;

-- Generated columns are only available after insertion. Inspect the typed keys here.
create function private.stamp_document() returns trigger language plpgsql security invoker set search_path='' as $$
declare prefs jsonb; months integer;
begin
  if new.file_name is not null and num_nonnulls(new.invoice_id,new.payment_id,new.expense_id,new.contract_id,new.employee_id)=1 then
    select settings->'work' into prefs from public.organizations where id=new.organization_id;
    months:=case when prefs->>'keepMonths' in ('6','12','24','36','60','120') then (prefs->>'keepMonths')::int else 0 end;
    if months>0 then new.keep_until:=((now() at time zone 'America/Argentina/Buenos_Aires')::date+make_interval(months=>months))::date; end if;
    if prefs->>'reviewFiles'='true' then new.review_state:='pending'; end if;
    new.file_kind:=coalesce(new.file_kind,'other');
  elsif new.file_kind is not null then
    raise exception 'unexpected_category' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.stamp_document() from public,anon,authenticated;
create trigger stamp_document before insert on public.record_notes for each row execute function private.stamp_document();

-- Never read private files via a permanent link. Removing a download is independent of retention.
alter policy record_proof_read on storage.objects using(
  bucket_id='work-evidence' and exists(select from public.record_notes n
    where n.file_name is not null and n.revoked_at is null and n.id::text=split_part(name,'/',4)
      and name=n.organization_id::text||'/'||n.area||'/'||n.record_id::text||'/'||n.id::text));

create function private.decide_record_file(team uuid, note uuid, decision text) returns void
language plpgsql security definer set search_path='' as $$
declare rec public.record_notes%rowtype; actor uuid:=auth.uid(); is_owner boolean;
begin
  select * into rec from public.record_notes where organization_id=team and id=note
    and file_name is not null and area in ('invoice','payment','expense','contract','staff') for update;
  -- Explicit checks here are necessary because the definer bypasses table policies.
  if not found or actor is null or not (case when rec.area='staff' then
      private.has_org_permission(team,'employees.view') and private.has_org_permission(team,'employees.records')
    else private.has_org_permission(team,'billing.view') end)
  then raise exception 'unavailable' using errcode='42501'; end if;
  is_owner:=exists(select from public.memberships where organization_id=team and user_id=actor and active and role='owner');
  if rec.revoked_at is not null then raise exception 'already_revoked' using errcode='40001'; end if;
  if decision='revoke' then
    if not is_owner and rec.created_by is distinct from actor then raise exception 'forbidden' using errcode='42501'; end if;
    update public.record_notes set revoked_by=actor,revoked_at=now() where id=note;
  elsif decision in ('approved','rejected') then
    if actor=rec.created_by or not (is_owner or (rec.area<>'staff' and private.has_org_permission(team,'billing.approve')))
    then raise exception 'forbidden' using errcode='42501'; end if;
    if rec.review_state is distinct from 'pending' then raise exception 'not_pending' using errcode='40001'; end if;
    update public.record_notes set review_state=decision,reviewed_by=actor,reviewed_at=now() where id=note;
  else raise exception 'invalid_decision' using errcode='22023'; end if;
end $$;
create function public.decide_record_file(team uuid,note uuid,decision text) returns void
language sql security invoker set search_path='' as $$
  select private.decide_record_file(team,note,decision)
$$;
revoke all on function private.decide_record_file(uuid,uuid,text),public.decide_record_file(uuid,uuid,text) from public,anon;
grant execute on function private.decide_record_file(uuid,uuid,text),public.decide_record_file(uuid,uuid,text) to authenticated;

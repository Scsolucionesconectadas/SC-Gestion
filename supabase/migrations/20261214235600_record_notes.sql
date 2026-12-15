-- Only a signed-in member with current access to the parent can read its evidence.
create unique index movement_record_pair on public.stock_movements(id,organization_id);
create unique index payment_record_pair on public.payments(id,organization_id);
create unique index expense_record_pair on public.operating_expenses(id,organization_id);

create table public.record_notes (
  id uuid primary key,
  organization_id uuid not null references public.organizations on delete cascade,
  appointment_id uuid, foreign key (appointment_id,organization_id) references public.service_jobs(id,organization_id) on delete cascade,
  movement_id uuid, foreign key (movement_id,organization_id) references public.stock_movements(id,organization_id) on delete cascade,
  sale_id uuid, foreign key (sale_id,organization_id) references public.stock_movements(id,organization_id) on delete cascade,
  shift_id uuid, foreign key (shift_id,organization_id) references public.pos_sessions(id,organization_id) on delete cascade,
  receipt_id uuid, foreign key (receipt_id,organization_id) references public.pos_tickets(id,organization_id) on delete cascade,
  purchase_id uuid, foreign key (purchase_id,organization_id) references public.purchase_orders(id,organization_id) on delete cascade,
  invoice_id uuid, foreign key (invoice_id,organization_id) references public.invoices(id,organization_id) on delete cascade,
  payment_id uuid, foreign key (payment_id,organization_id) references public.payments(id,organization_id) on delete cascade,
  expense_id uuid, foreign key (expense_id,organization_id) references public.operating_expenses(id,organization_id) on delete cascade,
  contract_id uuid, foreign key (contract_id,organization_id) references public.service_contracts(id,organization_id) on delete cascade,
  employee_id uuid, foreign key (employee_id,organization_id) references public.employees(id,organization_id) on delete cascade,
  check (num_nonnulls(appointment_id,movement_id,sale_id,shift_id,receipt_id,purchase_id,invoice_id,payment_id,expense_id,contract_id,employee_id)=1),
  area text generated always as (case
    when appointment_id is not null then 'agenda'
    when movement_id is not null then 'stock'
    when sale_id is not null then 'sales'
    when shift_id is not null then 'shift'
    when receipt_id is not null then 'receipt'
    when purchase_id is not null then 'purchases'
    when invoice_id is not null then 'invoice'
    when payment_id is not null then 'payment'
    when expense_id is not null then 'expense'
    when contract_id is not null then 'contract'
    when employee_id is not null then 'staff' end) stored,
  record_id uuid generated always as (coalesce(appointment_id,movement_id,sale_id,shift_id,receipt_id,purchase_id,invoice_id,payment_id,expense_id,contract_id,employee_id)) stored,
  body text not null check (length(btrim(body)) between 1 and 3000),
  mentions uuid[] not null default '{}' check (cardinality(mentions)<=30),
  file_name text check (length(btrim(file_name)) between 1 and 180 and file_name !~ '[[:cntrl:]/]'),
  file_type text check (file_type in ('image/png','image/jpeg','image/webp','application/pdf')),
  check ((file_name is null)=(file_type is null)),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index record_notes_timeline on public.record_notes(organization_id,area,record_id,created_at desc,id desc);
alter table public.record_notes enable row level security;
revoke all on public.record_notes from public,anon,authenticated;
grant select,insert(id,organization_id,appointment_id,movement_id,sale_id,shift_id,receipt_id,purchase_id,invoice_id,payment_id,expense_id,contract_id,employee_id,body,mentions,file_name,file_type)
  on public.record_notes to authenticated;

-- Security invoker so module, plan and cashier restrictions of the parent still apply.
create function private.record_access(team uuid, scope text, target uuid, writing boolean)
returns boolean language sql stable security invoker set search_path='' as $$
  select case scope
    when 'agenda' then private.has_org_permission(team,'agenda.view')
      and private.has_org_permission(team,'clients.view')
      and (not writing or private.has_org_permission(team,'agenda.write'))
      and exists(select from public.service_jobs r where r.organization_id=team and r.id=target and r.kind='agenda' and not r.blocked)
    when 'stock' then private.has_org_permission(team,'stock.view')
      and (not writing or private.has_org_permission(team,'stock.write'))
      and exists(select from public.stock_movements r where r.organization_id=team and r.id=target and r.kind<>'sale')
    when 'sales' then private.has_org_permission(team,'sales.view')
      and private.has_org_permission(team,'stock.view')
      and (not writing or private.has_org_permission(team,'sales.write'))
      and exists(select from public.stock_movements r where r.organization_id=team and r.id=target and r.kind='sale')
    when 'shift' then private.has_org_permission(team,'sales.view')
      and private.has_org_permission(team,'stock.view')
      and private.has_org_permission(team,'pos.use')
      and (not writing or private.has_org_permission(team,'sales.write'))
      and exists(select from public.pos_sessions r where r.organization_id=team and r.id=target)
    when 'receipt' then private.has_org_permission(team,'sales.view')
      and private.has_org_permission(team,'stock.view')
      and private.has_org_permission(team,'pos.use')
      and (not writing or private.has_org_permission(team,'sales.write'))
      and exists(select from public.pos_tickets r where r.organization_id=team and r.id=target)
    when 'purchases' then private.has_org_permission(team,'purchases.view')
      and (not writing or private.has_org_permission(team,'purchases.write'))
      and exists(select from public.purchase_orders r where r.organization_id=team and r.id=target)
    when 'invoice' then private.has_org_permission(team,'billing.view')
      and (not writing or private.has_org_permission(team,'billing.write'))
      and exists(select from public.invoices r where r.organization_id=team and r.id=target)
    when 'payment' then private.has_org_permission(team,'billing.view')
      and (not writing or private.has_org_permission(team,'billing.write'))
      and exists(select from public.payments r where r.organization_id=team and r.id=target)
    when 'expense' then private.has_org_permission(team,'billing.view')
      and (not writing or private.has_org_permission(team,'billing.write'))
      and exists(select from public.operating_expenses r where r.organization_id=team and r.id=target)
    when 'contract' then private.has_org_permission(team,'billing.view')
      and (not writing or private.has_org_permission(team,'billing.write'))
      and exists(select from public.service_contracts r where r.organization_id=team and r.id=target)
    when 'staff' then private.has_org_permission(team,'employees.view')
      and private.has_org_permission(team,'employees.records')
      and (not writing or private.has_org_permission(team,'employees.write'))
      and exists(select from public.employees r where r.organization_id=team and r.id=target)
    else false end
$$;
revoke all on function private.record_access(uuid,text,uuid,boolean) from public,anon;
grant execute on function private.record_access(uuid,text,uuid,boolean) to authenticated;
create policy notes_read on public.record_notes for select to authenticated
  using(private.record_access(organization_id,area,record_id,false));
create policy notes_write on public.record_notes for insert to authenticated
  with check(created_by=auth.uid() and private.record_access(organization_id,area,record_id,true));

create function private.record_upload(object_name text) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare path text[]:=string_to_array(object_name,'/');
begin
  if cardinality(path)<>4 then return false; end if;
  return path[4]::uuid::text=path[4] and path[1]::uuid::text=path[1] and path[3]::uuid::text=path[3]
    and private.record_access(path[1]::uuid,path[2],path[3]::uuid,true);
exception when invalid_text_representation then return false;
end $$;
revoke all on function private.record_upload(text) from public,anon;
grant execute on function private.record_upload(text) to authenticated;
create policy record_proof_add on storage.objects for insert to authenticated
  with check(bucket_id='work-evidence' and private.record_upload(name));
create policy record_proof_read on storage.objects for select to authenticated
  using(bucket_id='work-evidence' and exists(select from public.record_notes n
    where n.file_name is not null and n.id::text=split_part(name,'/',4)
      and name=n.organization_id::text||'/'||n.area||'/'||n.record_id::text||'/'||n.id::text));

-- After RLS and generation of area and record_id. An exception cancels the entire insert.
create function private.check_record_note() returns trigger language plpgsql security definer set search_path='' as $$
declare required text[]; cashier_id uuid; destination text;
begin
  if new.file_name is not null and not exists(select from storage.objects o where o.bucket_id='work-evidence'
    and o.name=new.organization_id::text||'/'||new.area||'/'||new.record_id::text||'/'||new.id::text
    and o.owner_id=auth.uid()::text and o.metadata->>'mimetype'=new.file_type
    and (o.metadata->>'size')::bigint between 1 and 15728640)
    then raise exception 'missing_file' using errcode='23514'; end if;
  if cardinality(new.mentions)=0 then return new; end if;
  if new.area='shift' then select cashier into strict cashier_id from public.pos_sessions where id=new.shift_id;
  elsif new.area='receipt' then select cashier into strict cashier_id from public.pos_tickets where id=new.receipt_id; end if;
  required:=case new.area
    when 'agenda' then array['agenda.view','clients.view']
    when 'stock' then array['stock.view']
    when 'sales' then array['sales.view','stock.view']
    when 'shift' then array['sales.view','stock.view','pos.use']
    when 'receipt' then array['sales.view','stock.view','pos.use']
    when 'purchases' then array['purchases.view']
    when 'invoice' then array['billing.view']
    when 'payment' then array['billing.view']
    when 'expense' then array['billing.view']
    when 'contract' then array['billing.view']
    when 'staff' then array['employees.view','employees.records']
    else array['invalid'] end;
  if exists(select from unnest(new.mentions) recipient(id) where not exists(
    select from public.memberships m join public.profiles p on p.id=m.user_id and p.active
    where m.active and m.organization_id=new.organization_id and m.user_id=recipient.id and
    (m.role='owner' or not exists(select from unnest(case when cashier_id is not null and cashier_id<>recipient.id
      then array_append(required,'pos.manage') else required end) r(code)
      where not coalesce((m.permission_overrides->>r.code)::boolean,
        exists(select from public.role_permission_defaults d where d.role=m.role and d.permission_code=r.code and d.allowed))))
  )) then raise exception 'invalid_recipient' using errcode='22023'; end if;
  destination:=case when new.area in ('invoice','payment','expense','contract') then 'billing'
    when new.area='staff' then 'employees' when new.area='purchases' then 'purchases' else 'operations' end;
  insert into public.notifications(organization_id,user_id,title,body,kind,entity_type,entity_id,action_url,dedupe_key)
    select new.organization_id,id,'Te mencionaron en una nota interna','Revisá el registro en el módulo correspondiente.',
      'info','record_'||new.area,new.record_id,'#'||destination,'record-note:'||new.id::text||':'||id::text
    from (select distinct unnest(new.mentions) id) recipients where id<>new.created_by
    on conflict(dedupe_key) do nothing;
  return new;
end $$;
revoke all on function private.check_record_note() from public,anon,authenticated;
create trigger check_record_note after insert on public.record_notes for each row execute function private.check_record_note();

create function private.log_reschedule() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  insert into public.record_notes(id,organization_id,appointment_id,body)
  values(gen_random_uuid(),new.organization_id,new.id,
    'Reprogramación · '||concat_ws(' · ',to_char(old.starts_at,'YYYY-MM-DD HH24:MI'),old.minutes||' min',old.resource,old.professional)
    ||' → '||concat_ws(' · ',to_char(new.starts_at,'YYYY-MM-DD HH24:MI'),new.minutes||' min',new.resource,new.professional));
  return new;
end $$;
revoke all on function private.log_reschedule() from public,anon,authenticated;
create trigger appointment_moved after update on public.service_jobs for each row
when (new.kind='agenda' and not new.blocked and
  (old.starts_at,old.minutes,old.resource,old.professional) is distinct from (new.starts_at,new.minutes,new.resource,new.professional))
execute function private.log_reschedule();

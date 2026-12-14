-- Defaults affect alerts only. No balances, rates or accepted proposals are rewritten.
alter table public.industry_profiles
  add column margin_goal int not null default 30 check(margin_goal between 0 and 100),
  add column renewal_notice int not null default 7 check(renewal_notice between 0 and 90),
  add column usage_notice int not null default 80 check(usage_notice between 1 and 100);
grant update(margin_goal,renewal_notice,usage_notice) on public.industry_profiles to authenticated;

create or replace function private.log_industry() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (not new.pos_enabled or not ('sales'=any(new.modules))) and exists(
    select 1 from public.pos_sessions where organization_id=new.organization_id and closed_at is null
  ) then raise exception 'open_register' using errcode='23514'; end if;
  new.revision:=old.revision+1;
  new.updated_at:=now();
  new.updated_by:=auth.uid();
  insert into public.industry_history(organization_id,revision,sectors,modules,updated_by,updated_at,plan_code,included,preferences)
    values(new.organization_id,new.revision,new.sectors,new.modules,new.updated_by,new.updated_at,new.plan_code,new.included,
      jsonb_build_object('agenda_minutes',new.agenda_minutes,'orders_minutes',new.orders_minutes,
        'stock_minimum',new.stock_minimum,'stock_depot',new.stock_depot,'sales_quantity',new.sales_quantity,
        'pos_register',new.pos_register,'pos_enabled',new.pos_enabled,'purchases_enabled',new.purchases_enabled,
        'purchase_days',new.purchase_days,'purchase_offers',new.purchase_offers,
        'paused_modules',new.paused_modules,'excluded_modules',new.excluded_modules,
        'contact_city',new.contact_city,'task_priority',new.task_priority,'project_priority',new.project_priority,
        'document_category',new.document_category,'payment_days',new.payment_days,
        'ticket_priority',new.ticket_priority,'mail_signature',new.mail_signature,'report_limit',new.report_limit,
        'meeting_minutes',new.meeting_minutes,'agenda_open',new.agenda_open,'agenda_close',new.agenda_close,
        'margin_goal',new.margin_goal,'renewal_notice',new.renewal_notice,'usage_notice',new.usage_notice,
        'agenda_days',new.agenda_days,'agenda_people',new.agenda_people,'agenda_rooms',new.agenda_rooms,'order_review',new.order_review));
  return new;
end $$;
create or replace trigger log_industry before update of sectors,modules,included,
  paused_modules,excluded_modules,contact_city,task_priority,project_priority,document_category,
  payment_days,ticket_priority,mail_signature,report_limit,meeting_minutes,
  margin_goal,renewal_notice,usage_notice,agenda_open,agenda_close,agenda_days,agenda_people,agenda_rooms,order_review,
  agenda_minutes,orders_minutes,stock_minimum,stock_depot,sales_quantity,
  pos_register,pos_enabled,purchases_enabled,purchase_days,purchase_offers on public.industry_profiles
  for each row execute function private.log_industry();

-- Lock the invoice before summing payments so simultaneous collections see the same ledger in order.
create or replace function private.apply_invoice_payment()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  invoice public.invoices%rowtype;
  previous public.payments%rowtype;
  collected numeric;
begin
  select * into strict invoice from public.invoices
  where id = new.invoice_id and organization_id = new.organization_id for update;

  select * into previous from public.payments where id = new.id;
  if found then
    if (previous.invoice_id, previous.organization_id, previous.created_by, previous.amount,
        previous.currency, previous.paid_at, previous.method, previous.reference, previous.notes)
       is not distinct from
       (new.invoice_id, new.organization_id, new.created_by, new.amount,
        new.currency, new.paid_at, new.method, new.reference, new.notes) then
      return null;
    end if;
    raise exception using errcode = '23505', message = 'Payment request already used';
  end if;

  -- Different request ids may refer to the same transfer. Check after obtaining the invoice lock.
  if nullif(btrim(new.reference),'') is not null and exists (
    select 1 from public.payments p where p.organization_id=new.organization_id
      and p.invoice_id=new.invoice_id and lower(btrim(p.reference))=lower(btrim(new.reference))
  ) then
    raise exception using errcode='23505', message='Payment reference already recorded for this document';
  end if;
  if invoice.document_type not in ('invoice','debit_note') or invoice.status not in ('issued', 'overdue', 'partially_paid') or invoice.currency <> new.currency then
    raise exception using errcode = '23514', message = 'Invoice cannot accept this payment';
  end if;
  select coalesce(sum(p.amount), 0) into collected from public.payments p
  where p.organization_id = new.organization_id and p.invoice_id = new.invoice_id and p.currency = new.currency;
  collected := collected + new.amount;
  if new.amount <= 0 or collected > invoice.total then
    raise exception using errcode = '23514', message = 'Payment exceeds outstanding balance or is invalid';
  end if;
  update public.invoices
  set status = case when collected = total then 'paid' else 'partially_paid' end
  where id = invoice.id and organization_id = invoice.organization_id;
  if not found then
    raise exception using errcode = '42501', message = 'Invoice update denied';
  end if;
  return new;
end;
$$;

create or replace view public.billing_summary with (security_invoker = true) as
with receipts as (
  select organization_id, invoice_id, currency, sum(amount) as paid
  from public.payments group by organization_id, invoice_id, currency
), balances as (
  select i.organization_id, i.currency,
    count(*) filter (where i.status not in ('draft', 'pending_approval', 'cancelled'))::integer as issued_documents,
    coalesce(sum(case when i.document_type='credit_note' then -i.total else i.total end) filter (where i.status not in ('draft', 'pending_approval', 'cancelled')), 0) as issued_total,
    coalesce(sum(greatest(i.total - coalesce(r.paid, 0), 0))
      filter (where i.document_type <> 'credit_note' and i.status in ('issued', 'partially_paid', 'overdue')), 0) as pending_total
  from public.invoices i left join receipts r on r.organization_id = i.organization_id and r.invoice_id = i.id and r.currency = i.currency
  where i.document_type in ('invoice','debit_note','credit_note')
  group by i.organization_id, i.currency
), collected as (
  select organization_id, currency, sum(paid) as paid_total from receipts group by organization_id, currency
)
select organization_id, currency, coalesce(issued_documents, 0) as issued_documents,
  coalesce(issued_total, 0)::numeric(14,2) as issued_total,
  coalesce(pending_total, 0)::numeric(14,2) as pending_total,
  coalesce(paid_total, 0)::numeric(14,2) as paid_total
from balances full join collected using (organization_id, currency);

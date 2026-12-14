-- Lock the invoice before summing payments so simultaneous collections see the same ledger in order.
create function private.apply_invoice_payment()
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

  if invoice.status not in ('issued', 'overdue', 'partially_paid') or invoice.currency <> new.currency then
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

create trigger apply_invoice_payment before insert on public.payments
for each row execute function private.apply_invoice_payment();

create function public.register_invoice_payment(
  p_id uuid, p_organization_id uuid, p_invoice_id uuid, p_amount numeric,
  p_paid_at timestamptz, p_method text, p_reference text, p_notes text
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  invoice_currency text;
begin
  select currency into strict invoice_currency from public.invoices
    where id = p_invoice_id and organization_id = p_organization_id;
  insert into public.payments (id, organization_id, invoice_id, amount, currency, paid_at, method, reference, notes, created_by)
    values (p_id, p_organization_id, p_invoice_id, p_amount, invoice_currency, p_paid_at, p_method, p_reference, p_notes, (select auth.uid()));
end;
$$;
revoke all on function public.register_invoice_payment(uuid,uuid,uuid,numeric,timestamptz,text,text,text) from public, anon;
grant execute on function public.register_invoice_payment(uuid,uuid,uuid,numeric,timestamptz,text,text,text) to authenticated;

create or replace view public.billing_summary with (security_invoker = true) as
with receipts as (
  select organization_id, invoice_id, currency, sum(amount) as paid
  from public.payments group by organization_id, invoice_id, currency
), balances as (
  select i.organization_id, i.currency,
    count(*) filter (where i.status not in ('draft', 'pending_approval', 'cancelled'))::integer as issued_documents,
    coalesce(sum(i.total) filter (where i.status not in ('draft', 'pending_approval', 'cancelled')), 0) as issued_total,
    coalesce(sum(greatest(i.total - coalesce(r.paid, 0), 0))
      filter (where i.status in ('issued', 'partially_paid', 'overdue')), 0) as pending_total
  from public.invoices i left join receipts r on r.organization_id = i.organization_id and r.invoice_id = i.id and r.currency = i.currency
  group by i.organization_id, i.currency
), collected as (
  select organization_id, currency, sum(paid) as paid_total from receipts group by organization_id, currency
)
select organization_id, currency, coalesce(issued_documents, 0) as issued_documents,
  coalesce(issued_total, 0)::numeric(14,2) as issued_total,
  coalesce(pending_total, 0)::numeric(14,2) as pending_total,
  coalesce(paid_total, 0)::numeric(14,2) as paid_total
from balances full join collected using (organization_id, currency);

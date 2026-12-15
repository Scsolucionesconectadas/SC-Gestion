-- Opt-in corporate identity for the existing, authenticated client projection only.
create or replace function private.client_portal() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.portal_auth_ready() then
    raise exception 'authentication_required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'access_id',a.id,'company',o.name,'client',c.business_name,'expires_at',a.expires_at,
    'brand',case when o.settings#>'{appearance,portal}'='true'::jsonb then jsonb_build_object(
      'color',case when o.brand_color ~ '^#[0-9A-Fa-f]{6}$' then o.brand_color end,
      'logo',case when length(o.logo_url)<=190000 and o.logo_url ~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$'
        then o.logo_url end) end,
    'orders',case when 'orders'=any(a.sections) and 'orders'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('id',j.id,'title',j.title,'status',j.approval,'date',j.starts_at::date,
        'time',to_char(j.starts_at,'HH24:MI'),'minutes',j.minutes,'revision',j.revision)
      from public.service_jobs j where j.organization_id=a.organization_id and j.client_id=c.id
        and j.kind='orders' and j.status<>'cancelled' and j.approval<>'none'
      order by (j.approval='pending') desc,j.starts_at desc,j.id limit 30) end,
    'projects',case when 'projects'=any(a.sections) and 'projects'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',p.name,'status',p.status,'progress',p.progress,'date',p.due_date)
      from public.projects p where p.organization_id=a.organization_id and p.client_id=c.id
      order by p.updated_at desc,p.id limit 30) end,
    'quotes',case when 'quotes'=any(a.sections) and 'quotes'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',q.document_code,'status',q.status,'amount',q.amount,'currency',q.currency,'date',q.valid_until)
      from public.proposals q where q.organization_id=a.organization_id and q.converted_client_id=c.id
      and q.status in ('enviada','aceptada','rechazada','vencida')
      order by q.updated_at desc,q.id limit 30) end,
    'billing',case when 'billing'=any(a.sections) and 'billing'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',b.internal_number,'status',b.status,'amount',b.total,'currency',b.currency,'date',b.issue_date,
        'balance',case when b.document_type not in ('invoice','debit_note') then null
          when b.status='paid' then 0 else greatest(0,b.total-coalesce((select sum(pay.amount) from public.payments pay
          where pay.invoice_id=b.id and pay.organization_id=b.organization_id and pay.currency=b.currency),0)) end)
      from public.invoices b where b.organization_id=a.organization_id and b.client_id=c.id
      and b.status in ('issued','partially_paid','paid','overdue') and not b.is_fiscal
      order by b.issue_date desc nulls last,b.id limit 30) end,
    'support',case when 'support'=any(a.sections) and 'support'=any(private.portal_sections(ip)) then array(
      select jsonb_build_object('title',t.subject,'status',t.status,'date',t.target_on,
        'replies',array(select jsonb_build_object('body',m.message,'sent_at',m.created_at)
          from public.support_messages m where m.organization_id=t.organization_id and m.ticket_id=t.id
          and m.kind='answer' and m.portal_visible order by m.revision desc limit 20))
      from public.support_tickets t where t.organization_id=a.organization_id and t.client_id=c.id
      order by t.created_at desc,t.id limit 30) end
    ) order by o.name,c.business_name,a.id),'[]'::jsonb)
    from private.portal_access a join public.organizations o on o.id=a.organization_id and o.status='active'
    join public.industry_profiles ip on ip.organization_id=a.organization_id
    join public.clients c on c.id=a.client_id and c.organization_id=a.organization_id
      and c.status='active' and c.merged_into_id is null and lower(trim(c.email))=a.email
    where a.viewer=auth.uid() and a.revoked_at is null and a.expires_at>now()
      and private.portal_identity(a.viewer,a.email));
end $$;

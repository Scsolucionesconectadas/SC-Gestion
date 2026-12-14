-- Run with the administrative SQL editor in each project, after restoring
-- the original schema and before applying subsequent ERP migrations.
-- Exposes only counts and aggregate digests, never rows or credential values.
with rows_to_check as (
  select 'private.insight_rules' as relation, to_jsonb(t) as payload from private.insight_rules t
  union all
  select 'private.insight_events' as relation, to_jsonb(t) as payload from private.insight_events t
  union all
  select 'private.team_invitations' as relation, to_jsonb(t) as payload from private.team_invitations t
  union all
  select 'public.navigation_preferences' as relation, to_jsonb(t) as payload from public.navigation_preferences t
  union all
  select 'public.suppliers' as relation, to_jsonb(t) as payload from public.suppliers t
  union all
  select 'public.purchase_limits' as relation, to_jsonb(t) as payload from public.purchase_limits t
  union all
  select 'public.purchase_orders' as relation, to_jsonb(t) as payload from public.purchase_orders t
  union all
  select 'public.purchase_lines', to_jsonb(t) from public.purchase_lines t
  union all
  select 'public.purchase_quotes' as relation, to_jsonb(t) as payload from public.purchase_quotes t
  union all
  select 'public.purchase_receipts' as relation, to_jsonb(t) as payload from public.purchase_receipts t
  union all
  select 'private.portal_access' as relation, to_jsonb(t) as payload from private.portal_access t
  union all
  select 'private.sc_events' as relation, to_jsonb(t) as payload from private.sc_events t
  union all
  select 'private.sc_subscriptions' as relation, to_jsonb(t) as payload from private.sc_subscriptions t
  union all
  select 'public.operating_expenses' as relation, to_jsonb(t) as payload from public.operating_expenses t
  union all
  select 'public.project_hour_rates' as relation, to_jsonb(t) as payload from public.project_hour_rates t
  union all
  select 'public.project_time_costs' as relation, to_jsonb(t) as payload from public.project_time_costs t
  union all
  select 'public.staff_catalog' as relation, to_jsonb(t) as payload from public.staff_catalog t
  union all
  select 'public.staff_files' as relation, to_jsonb(t) as payload from public.staff_files t
  union all
  select 'public.staff_days' as relation, to_jsonb(t) as payload from public.staff_days t
  union all
  select 'public.staff_history' as relation, to_jsonb(t) as payload from public.staff_history t
  union all
  select 'public.service_contracts' as relation, to_jsonb(t) as payload from public.service_contracts t
  union all
  select 'public.service_periods' as relation, to_jsonb(t) as payload from public.service_periods t
  union all
  select 'public.support_tickets' as relation, to_jsonb(t) as payload from public.support_tickets t
  union all
  select 'public.support_messages' as relation, to_jsonb(t) as payload from public.support_messages t
  union all
  select 'private.sc_operators' as relation, to_jsonb(t) as payload from private.sc_operators t
  union all
  select 'public.activity_log' as relation, to_jsonb(t) as payload from public.activity_log t
  union all
  select 'public.agent_definitions' as relation, to_jsonb(t) as payload from public.agent_definitions t
  union all
  select 'public.agent_runs' as relation, to_jsonb(t) as payload from public.agent_runs t
  union all
  select 'public.agent_versions' as relation, to_jsonb(t) as payload from public.agent_versions t
  union all
  select 'public.chatgpt_connections' as relation, to_jsonb(t) as payload from public.chatgpt_connections t
  union all
  select 'public.chatgpt_oauth_transactions' as relation, to_jsonb(t) as payload from public.chatgpt_oauth_transactions t
  union all
  select 'public.clients' as relation, to_jsonb(t) as payload from public.clients t
  union all
  select 'public.documents' as relation, to_jsonb(t) as payload from public.documents t
  union all
  select 'public.email_messages' as relation, to_jsonb(t) as payload from public.email_messages t
  union all
  select 'public.email_templates' as relation, to_jsonb(t) as payload from public.email_templates t
  union all
  select 'public.employees' as relation, to_jsonb(t) as payload from public.employees t
  union all
  select 'public.generated_documents' as relation, to_jsonb(t) as payload from public.generated_documents t
  union all
  select 'public.industry_history' as relation, to_jsonb(t) as payload from public.industry_history t
  union all
  select 'public.industry_profiles' as relation, to_jsonb(t) as payload from public.industry_profiles t
  union all
  select 'public.interactions' as relation, to_jsonb(t) as payload from public.interactions t
  union all
  select 'public.invoice_items' as relation, to_jsonb(t) as payload from public.invoice_items t
  union all
  select 'public.invoices' as relation, to_jsonb(t) as payload from public.invoices t
  union all
  select 'public.meetings' as relation, to_jsonb(t) as payload from public.meetings t
  union all
  select 'public.memberships' as relation, to_jsonb(t) as payload from public.memberships t
  union all
  select 'public.notifications' as relation, to_jsonb(t) as payload from public.notifications t
  union all
  select 'public.organizations' as relation, to_jsonb(t) as payload from public.organizations t
  union all
  select 'public.password_recovery_attempts' as relation, to_jsonb(t) as payload from public.password_recovery_attempts t
  union all
  select 'public.payments' as relation, to_jsonb(t) as payload from public.payments t
  union all
  select 'public.permission_catalog' as relation, to_jsonb(t) as payload from public.permission_catalog t
  union all
  select 'public.pipeline_saved_views' as relation, to_jsonb(t) as payload from public.pipeline_saved_views t
  union all
  select 'public.pipeline_stages' as relation, to_jsonb(t) as payload from public.pipeline_stages t
  union all
  select 'public.pricing_catalog' as relation, to_jsonb(t) as payload from public.pricing_catalog t
  union all
  select 'public.profiles' as relation, to_jsonb(t) as payload from public.profiles t
  union all
  select 'public.project_comments' as relation, to_jsonb(t) as payload from public.project_comments t
  union all
  select 'public.project_milestones' as relation, to_jsonb(t) as payload from public.project_milestones t
  union all
  select 'public.project_time_entries' as relation, to_jsonb(t) as payload from public.project_time_entries t
  union all
  select 'public.projects' as relation, to_jsonb(t) as payload from public.projects t
  union all
  select 'public.proposal_items' as relation, to_jsonb(t) as payload from public.proposal_items t
  union all
  select 'public.proposal_sections' as relation, to_jsonb(t) as payload from public.proposal_sections t
  union all
  select 'public.proposal_versions' as relation, to_jsonb(t) as payload from public.proposal_versions t
  union all
  select 'public.proposals' as relation, to_jsonb(t) as payload from public.proposals t
  union all
  select 'public.prospect_stage_history' as relation, to_jsonb(t) as payload from public.prospect_stage_history t
  union all
  select 'public.prospects' as relation, to_jsonb(t) as payload from public.prospects t
  union all
  select 'public.quote_estimates' as relation, to_jsonb(t) as payload from public.quote_estimates t
  union all
  select 'public.recovery_email_verifications' as relation, to_jsonb(t) as payload from public.recovery_email_verifications t
  union all
  select 'public.role_permission_defaults' as relation, to_jsonb(t) as payload from public.role_permission_defaults t
  union all
  select 'public.service_jobs' as relation, to_jsonb(t) as payload from public.service_jobs t
  union all
  select 'public.stock_items' as relation, to_jsonb(t) as payload from public.stock_items t
  union all
  select 'public.depot_leads', to_jsonb(t) from public.depot_leads t
  union all
  select 'public.stock_movements' as relation, to_jsonb(t) as payload from public.stock_movements t
  union all
  select 'public.pos_catalog', to_jsonb(t) from public.pos_catalog t
  union all
  select 'public.pos_sessions', to_jsonb(t) from public.pos_sessions t
  union all
  select 'public.pos_tickets', to_jsonb(t) from public.pos_tickets t
  union all
  select 'public.task_comments' as relation, to_jsonb(t) as payload from public.task_comments t
  union all
  select 'public.task_watchers' as relation, to_jsonb(t) as payload from public.task_watchers t
  union all
  select 'public.tasks' as relation, to_jsonb(t) as payload from public.tasks t
  union all
  select 'auth.users', jsonb_build_array(id,email_confirmed_at is not null,phone_confirmed_at is not null) from auth.users
  union all
  select 'auth.identities', jsonb_build_array(id,user_id,provider) from auth.identities
  union all
  select 'storage.buckets', jsonb_build_array(id,public,file_size_limit,allowed_mime_types) from storage.buckets
  union all
  select 'storage.objects', jsonb_build_array(bucket_id,name,metadata->>'size',metadata->>'mimetype',owner_id) from storage.objects
  union all
  select 'schema.migrations', jsonb_build_array(version,name) from supabase_migrations.schema_migrations
  union all
  select 'schema.realtime', jsonb_build_array(schemaname,tablename) from pg_publication_tables where pubname='supabase_realtime'
  union all
  select 'schema.tables', jsonb_build_array(n.nspname,c.relname,c.relrowsecurity,c.relforcerowsecurity)
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('private','public') and c.relkind in ('r','p')
  union all
  select 'schema.policies', jsonb_build_array(schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check)
    from pg_policies where schemaname in ('public','private','storage')
  union all
  select 'schema.triggers', jsonb_build_array(n.nspname,c.relname,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid))
    from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
    where not t.tgisinternal and (n.nspname in ('private','public') or
      (n.nspname in ('auth','storage') and t.tgfoid in
        (select p.oid from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname in ('public','private'))))
), fingerprints as (
  select relation,encode(sha256(convert_to(payload::text,'UTF8')),'hex') as digest from rows_to_check
), totals as (
  select relation,count(*) as n,encode(sha256(convert_to(string_agg(digest,'' order by digest collate "C"),'UTF8')),'hex') as signature
    from fingerprints group by relation
)
select jsonb_build_object('version',1,
  'disabled_rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity),
  'checked', (select jsonb_object_agg(relation,jsonb_build_array(n,signature)) from totals)
) as sc_manifest;

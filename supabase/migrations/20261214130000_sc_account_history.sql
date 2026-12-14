-- Short, on-demand history. Never expose the private event log or actor identifiers.
create function private.sc_account_history(target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if private.sc_operator_home() is null then
    raise exception 'operator_required' using errcode='42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'at',e.occurred_at,'action',e.action,'actor',p.full_name,
      'before',e.details->>'before','after',e.details->>'after',
      'seats',e.details->'seats','status',e.details->>'status','review',e.details->>'review'
    ) order by e.id desc),'[]'::jsonb)
    from (select id,occurred_at,action,actor,details from private.sc_events
          where target_org=target order by id desc limit 20) e
    left join public.profiles p on p.id=e.actor
  );
end $$;
create function public.sc_account_history(target uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.sc_account_history(target)
$$;
revoke all on function private.sc_account_history(uuid),public.sc_account_history(uuid) from public,anon;
grant execute on function private.sc_account_history(uuid),public.sc_account_history(uuid) to authenticated;

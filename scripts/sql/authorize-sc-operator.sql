-- Privileged, manual, one-time enrollment after the SC owner approves both UUIDs.
-- psql -X -v ON_ERROR_STOP=1 -v sc_id=... -v operator_id=... -f scripts/sql/authorize-sc-operator.sql
begin;
select set_config('sc.home',:'sc_id',true), set_config('sc.actor',:'operator_id',true);
do $$
declare home uuid:=current_setting('sc.home')::uuid; actor uuid:=current_setting('sc.actor')::uuid;
begin
  lock table private.sc_operators in share row exclusive mode;
  if not exists(
    select 1 from public.organizations o join public.memberships m on m.organization_id=o.id
      join public.profiles p on m.user_id=p.id
    where o.id=home and o.slug='soluciones-conectadas' and o.status='active'
      and m.user_id=actor and m.active and m.role='owner' and p.active
  ) or exists(select 1 from private.sc_operators where home_id<>home) then
    raise exception 'Check approved SC company and active owner';
  end if;
  insert into private.sc_operators(user_id,home_id) values(actor,home) on conflict(user_id) do nothing;
end $$;
commit;

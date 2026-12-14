-- Navigation preferences belong to a single active membership, even for company owners.
create table public.navigation_preferences(
  organization_id uuid not null,
  user_id uuid not null default auth.uid(),
  home_view text check(home_view in ('dashboard','operations','prospects','pipeline','budgets','clients',
    'projects','followups','tasks','support','documents','purchases','billing','communications','reports',
    'employees','team','platform','settings')),
  favorites text[] not null default '{}' check(
    cardinality(favorites)<=40 and coalesce(array_ndims(favorites),1)=1 and
    array_position(favorites,null) is null and favorites <@ array[
      'dashboard','operations','prospects','pipeline','budgets','clients','projects','followups','tasks',
      'support','documents','purchases','billing','communications','reports','employees','team','platform',
      'settings','agents','agenda','orders','sales','stock','pos']),
  revision integer not null default 1 check(revision>0),
  primary key(organization_id,user_id),
  foreign key(organization_id,user_id) references public.memberships(organization_id,user_id) on delete cascade
);
alter table public.navigation_preferences enable row level security;
revoke all on public.navigation_preferences from public,anon,authenticated;
grant select,insert(organization_id,user_id,home_view,favorites),update(home_view,favorites,revision)
  on public.navigation_preferences to authenticated;
create policy personal_navigation on public.navigation_preferences for all to authenticated
  using (user_id=(select auth.uid()) and private.is_org_member(organization_id))
  with check (user_id=(select auth.uid()) and private.is_org_member(organization_id));

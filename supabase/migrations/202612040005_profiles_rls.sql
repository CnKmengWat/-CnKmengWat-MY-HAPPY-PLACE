-- NANORA profiles access policies
-- Authenticated users may view community profiles; each user may create/update only their own row.
alter table public.profiles enable row level security;

grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "NANORA profiles readable by authenticated users" on public.profiles;
create policy "NANORA profiles readable by authenticated users"
on public.profiles
for select
to authenticated
using (true);

drop policy if exists "NANORA users insert own profile" on public.profiles;
create policy "NANORA users insert own profile"
on public.profiles
for insert
to authenticated
with check (id = (select auth.uid()));

drop policy if exists "NANORA users update own profile" on public.profiles;
create policy "NANORA users update own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

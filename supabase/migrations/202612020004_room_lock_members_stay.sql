-- NANORA: room lock keeps existing members inside while blocking new members.
-- Run once in Supabase SQL Editor.

create or replace function public.nan_room_is_locked(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select r.is_locked from public.rooms r where r.id = target_room_id), false);
$$;

create or replace function public.nan_room_can_manage_lock(target_room_id uuid, actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rooms r
    where r.id = target_room_id and r.host_id = actor_id
  ) or exists (
    select 1 from public.room_admins a
    where a.room_id = target_room_id and a.user_id = actor_id
  );
$$;

create or replace function public.nan_room_check_access(target_room_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  room_locked boolean;
begin
  if actor is null then raise exception 'Login required'; end if;

  if exists (
    select 1 from public.room_bans b
    where b.room_id = target_room_id and b.user_id = actor
  ) then
    return 'banned';
  end if;

  select r.is_locked into room_locked
  from public.rooms r where r.id = target_room_id;
  if not found then raise exception 'Room not found'; end if;

  -- Existing members can reconnect and keep talking while the room is locked.
  if room_locked
     and not public.nan_room_can_manage_lock(target_room_id, actor)
     and not exists (
       select 1 from public.room_members rm
       where rm.room_id = target_room_id and rm.user_id = actor
     ) then
    return 'locked';
  end if;

  return 'ok';
end;
$$;

create or replace function public.nan_room_set_lock(
  target_room_id uuid,
  should_lock boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Login required'; end if;
  if not public.nan_room_can_manage_lock(target_room_id, actor) then
    raise exception 'Only the room owner or admin can lock or unlock this room';
  end if;

  update public.rooms
     set is_locked = coalesce(should_lock, false)
   where id = target_room_id;

  if not found then raise exception 'Room not found'; end if;
  return true;
end;
$$;

-- Members cannot delete their own membership while locked.
drop policy if exists "Users leave as themselves" on public.room_members;
create policy "Users leave as themselves"
on public.room_members
for delete
to authenticated
using (
  auth.uid() = user_id
  and not public.nan_room_is_locked(room_id)
);

-- New outsiders cannot add themselves while locked. Existing members do not
-- need to re-insert their membership when reconnecting; owner/admin can enter.
drop policy if exists "Users join as themselves" on public.room_members;
create policy "Users join as themselves"
on public.room_members
for insert
to authenticated
with check (
  auth.uid() = user_id
  and (
    not public.nan_room_is_locked(room_id)
    or public.nan_room_can_manage_lock(room_id, auth.uid())
  )
);

grant execute on function public.nan_room_is_locked(uuid) to authenticated;
grant execute on function public.nan_room_can_manage_lock(uuid,uuid) to authenticated;
grant execute on function public.nan_room_check_access(uuid) to authenticated;
grant execute on function public.nan_room_set_lock(uuid,boolean) to authenticated;

-- Deliver lock/unlock changes to every connected member in real time.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end
$$;

-- Members of private rooms must be able to read their own room state,
-- including realtime lock/unlock updates.
drop policy if exists "Rooms are viewable by everyone" on public.rooms;
create policy "Rooms are viewable by everyone"
on public.rooms
for select
using (
  room_type = 'Public'
  or auth.uid() = host_id
  or exists (
    select 1 from public.room_members rm
    where rm.room_id = id and rm.user_id = auth.uid()
  )
);

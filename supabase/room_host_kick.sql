-- NANORA: allow the current Party Room owner to kick a participant.
-- Run once in Supabase SQL Editor. The existing room_moderation table and
-- Realtime publication are created by supabase/migrations/202612010001_admin_system.sql.

create or replace function public.nan_room_host_kick(
  target_user_id uuid,
  target_room_id uuid,
  action_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  room_host_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Login required';
  end if;

  select host_id into room_host_id
  from public.rooms
  where id = target_room_id;

  if room_host_id is null then
    raise exception 'Room not found';
  end if;

  if auth.uid() <> room_host_id then
    raise exception 'Only this room owner can kick participants';
  end if;

  if target_user_id = room_host_id then
    raise exception 'Room owner cannot kick themselves';
  end if;

  if not exists (
    select 1 from public.room_members
    where room_id = target_room_id and user_id = target_user_id
  ) then
    raise exception 'Participant is not in this room';
  end if;

  insert into public.room_moderation(room_id,user_id,action,reason,actor_id)
  values(target_room_id,target_user_id,'kick',coalesce(action_reason,''),auth.uid());

  delete from public.room_members
  where room_id = target_room_id and user_id = target_user_id;
end;
$$;

revoke all on function public.nan_room_host_kick(uuid,uuid,text) from public;
grant execute on function public.nan_room_host_kick(uuid,uuid,text) to authenticated;

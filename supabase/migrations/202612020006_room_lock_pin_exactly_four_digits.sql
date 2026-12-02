-- NANORA: set and verify an exactly four-digit room lock PIN.
-- Run this migration in Supabase SQL Editor.

create or replace function public.nan_room_set_lock_pin(
  target_room_id uuid,
  should_lock boolean,
  lock_pin text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  actor uuid := auth.uid();
  saved_hash text;
begin
  if actor is null then
    raise exception 'Login required';
  end if;

  if not public.nan_room_can_manage_lock(target_room_id, actor) then
    raise exception 'Only the room owner or admin can lock or unlock this room';
  end if;

  if lock_pin is null or lock_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must contain exactly 4 digits';
  end if;

  if coalesce(should_lock, false) then
    update public.rooms
       set is_locked = true,
           lock_pin_hash = extensions.crypt(lock_pin, extensions.gen_salt('bf'))
     where id = target_room_id;

    if not found then
      raise exception 'Room not found';
    end if;
  else
    select r.lock_pin_hash
      into saved_hash
      from public.rooms as r
     where r.id = target_room_id
     for update;

    if not found then
      raise exception 'Room not found';
    end if;

    if saved_hash is not null
       and extensions.crypt(lock_pin, saved_hash) <> saved_hash then
      raise exception 'Incorrect room PIN';
    end if;

    update public.rooms
       set is_locked = false,
           lock_pin_hash = null
     where id = target_room_id;
  end if;

  return true;
end;
$fn$;

revoke all on function public.nan_room_set_lock_pin(uuid, boolean, text) from public;
grant execute on function public.nan_room_set_lock_pin(uuid, boolean, text) to authenticated;

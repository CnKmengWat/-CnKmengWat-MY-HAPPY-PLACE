-- NANORA: PIN protection for locked voice rooms.
-- Run this once in Supabase SQL Editor before using the Room PIN feature.
create extension if not exists pgcrypto with schema extensions;

alter table public.rooms
  add column if not exists unlock_pin_hash text;

create or replace function public.nan_room_set_unlock_pin(
  target_room_id uuid,
  target_pin text
) returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Login required'; end if;
  if target_pin is null or target_pin !~ '^[0-9]{4,6}$' then
    raise exception 'PIN must contain 4 to 6 digits';
  end if;

  update public.rooms
     set unlock_pin_hash = crypt(target_pin, gen_salt('bf'))
   where id = target_room_id and host_id = actor;

  if not found then raise exception 'Only the room owner can set the PIN'; end if;
  return true;
end;
$$;

create or replace function public.nan_room_verify_unlock_pin(
  target_room_id uuid,
  target_pin text
) returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare stored_hash text;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if target_pin is null or target_pin !~ '^[0-9]{4,6}$' then return false; end if;

  select unlock_pin_hash into stored_hash
    from public.rooms
   where id = target_room_id;

  if stored_hash is null then return false; end if;
  if exists (
    select 1 from public.room_bans
     where room_id = target_room_id and user_id = auth.uid()
  ) then return false; end if;

  return crypt(target_pin, stored_hash) = stored_hash;
end;
$$;

revoke all on function public.nan_room_set_unlock_pin(uuid,text) from public;
revoke all on function public.nan_room_verify_unlock_pin(uuid,text) from public;
grant execute on function public.nan_room_set_unlock_pin(uuid,text) to authenticated;
grant execute on function public.nan_room_verify_unlock_pin(uuid,text) to authenticated;

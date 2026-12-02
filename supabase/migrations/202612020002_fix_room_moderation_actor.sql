-- Fix NANORA Room moderation: room_moderation.actor_id is NOT NULL.
-- The previous RPC omitted actor_id, causing Kick / Ban / Mute / Unmute inserts to fail.
create or replace function public.nan_room_moderate_member(
 target_room_id uuid,
 target_user_id uuid,
 moderation_action text
) returns boolean
language plpgsql
security definer
set search_path=public
as $$
declare
 actor uuid := auth.uid();
 host uuid;
 actor_role text;
 target_role text;
begin
 if actor is null then raise exception 'Login required'; end if;
 if moderation_action not in ('kick','mute','unmute','ban','unban','promote_admin','remove_admin','lock','unlock') then
   raise exception 'Unsupported moderation action';
 end if;

 select host_id into host
 from public.rooms
 where id=target_room_id
 for update;
 if not found then raise exception 'Room not found'; end if;

 if actor=host then
   actor_role := 'owner';
 elsif exists(select 1 from public.room_admins where room_id=target_room_id and user_id=actor) then
   actor_role := 'admin';
 else
   raise exception 'Only room owner or admin can do this';
 end if;

 if target_user_id is not null then
   if target_user_id=host then raise exception 'Cannot moderate the room owner'; end if;
   if exists(select 1 from public.room_admins where room_id=target_room_id and user_id=target_user_id) then
     target_role := 'admin';
   else
     target_role := 'member';
   end if;
   if actor_role='admin' and target_role='admin' then
     raise exception 'Admins cannot moderate other admins';
   end if;
 end if;

 if moderation_action in ('promote_admin','remove_admin') and actor_role<>'owner' then
   raise exception 'Only owner can manage admins';
 end if;

 if moderation_action in ('kick','mute','unmute','ban') then
   if target_user_id is null or target_user_id=actor then
     raise exception 'Invalid moderation target';
   end if;
   if moderation_action='ban' then
     insert into public.room_bans(room_id,user_id,banned_by)
     values(target_room_id,target_user_id,actor)
     on conflict(room_id,user_id) do update
       set banned_by=excluded.banned_by,created_at=now();
   end if;
   insert into public.room_moderation(room_id,user_id,action,reason,actor_id,created_at)
   values(target_room_id,target_user_id,moderation_action,'',actor,now());

 elsif moderation_action='unban' then
   delete from public.room_bans
   where room_id=target_room_id and user_id=target_user_id;

 elsif moderation_action='promote_admin' then
   insert into public.room_admins(room_id,user_id,assigned_by)
   values(target_room_id,target_user_id,actor)
   on conflict(room_id,user_id) do nothing;

 elsif moderation_action='remove_admin' then
   delete from public.room_admins
   where room_id=target_room_id and user_id=target_user_id;

 elsif moderation_action='lock' then
   update public.rooms set is_locked=true where id=target_room_id;

 elsif moderation_action='unlock' then
   update public.rooms set is_locked=false where id=target_room_id;
 end if;

 return true;
end;
$$;

grant execute on function public.nan_room_moderate_member(uuid,uuid,text) to authenticated;

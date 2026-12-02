-- NANORA: allow room owners/admins to view banned users and unban them from the room menu.
create or replace function public.nan_room_list_bans(target_room_id uuid)
returns table(
 user_id uuid,
 display_name text,
 profile_id text,
 avatar_url text,
 banned_at timestamptz
)
language plpgsql
security definer
set search_path=public
as $$
declare
 actor uuid := auth.uid();
 host uuid;
begin
 if actor is null then raise exception 'Login required'; end if;
 select host_id into host from public.rooms where id=target_room_id;
 if not found then raise exception 'Room not found'; end if;
 if actor<>host and not exists(
   select 1 from public.room_admins
   where room_id=target_room_id and user_id=actor
 ) then
   raise exception 'Only room owner or admin can view banned members';
 end if;

 return query
 select b.user_id,
        coalesce(p.display_name,'NAN Friend'),
        coalesce(p.profile_id::text,''),
        p.avatar_url,
        b.created_at
 from public.room_bans b
 left join public.profiles p on p.id=b.user_id
 where b.room_id=target_room_id
 order by b.created_at desc;
end;
$$;

grant execute on function public.nan_room_list_bans(uuid) to authenticated;

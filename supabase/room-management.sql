-- NANORA Room Management: run once in Supabase SQL Editor.
-- Owner + appointed Admins can moderate. Admins cannot moderate Owner/Admin peers.
alter table public.rooms add column if not exists is_locked boolean not null default false;

create table if not exists public.room_admins (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (room_id,user_id)
);
create table if not exists public.room_bans (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  banned_by uuid not null references auth.users(id),
  reason text,
  created_at timestamptz not null default now(),
  primary key (room_id,user_id)
);
alter table public.room_admins enable row level security;
alter table public.room_bans enable row level security;

drop function if exists public.nan_room_member_roles(uuid,uuid[]);
create function public.nan_room_member_roles(target_room_id uuid, member_ids uuid[])
returns table(user_id uuid, role text)
language sql security definer set search_path=public
as $$
  select requested.user_id,
    case when r.host_id=requested.user_id then 'owner'
         when a.user_id is not null then 'admin'
         else 'member' end as role
  from (select distinct unnest(coalesce(member_ids,'{}'::uuid[])) as user_id) requested
  cross join public.rooms r
  left join public.room_admins a on a.room_id=r.id and a.user_id=requested.user_id
  where r.id=target_room_id;
$$;

create or replace function public.nan_room_is_banned(target_room_id uuid,target_user_id uuid)
returns boolean language sql security definer set search_path=public
as $$ select exists(select 1 from public.room_bans b where b.room_id=target_room_id and b.user_id=target_user_id); $$;

create or replace function public.nan_room_check_access(target_room_id uuid)
returns text language plpgsql security definer set search_path=public
as $$
declare actor uuid:=auth.uid(); host uuid; locked boolean;
begin
 if actor is null then raise exception 'Login required'; end if;
 select r.host_id,r.is_locked into host,locked from public.rooms r where r.id=target_room_id;
 if not found then raise exception 'Room not found'; end if;
 if exists(select 1 from public.room_bans b where b.room_id=target_room_id and b.user_id=actor) then return 'banned'; end if;
 if locked and actor<>host and not exists(select 1 from public.room_admins a where a.room_id=target_room_id and a.user_id=actor) then return 'locked'; end if;
 return 'ok';
end $$;

create or replace function public.nan_room_moderate_member(
 target_room_id uuid,target_user_id uuid,moderation_action text
) returns boolean language plpgsql security definer set search_path=public
as $$
declare actor uuid:=auth.uid(); host uuid; actor_role text; target_role text;
begin
 if actor is null then raise exception 'Login required'; end if;
 select host_id into host from public.rooms where id=target_room_id for update;
 if not found then raise exception 'Room not found'; end if;
 if actor=host then actor_role:='owner';
 elsif exists(select 1 from public.room_admins where room_id=target_room_id and user_id=actor) then actor_role:='admin';
 else raise exception 'Only room owner or admin can do this'; end if;

 if moderation_action in ('kick','mute','unmute','ban','unban','promote_admin','remove_admin') then
   if target_user_id=host then raise exception 'Cannot moderate the room owner'; end if;
   if exists(select 1 from public.room_admins where room_id=target_room_id and user_id=target_user_id) then target_role:='admin'; else target_role:='member'; end if;
   if actor_role='admin' and target_role='admin' then raise exception 'Admins cannot moderate other admins'; end if;
 end if;
 if moderation_action in ('promote_admin','remove_admin') and actor_role<>'owner' then raise exception 'Only owner can manage admins'; end if;
 if moderation_action in ('kick','mute','unmute','ban') then
   if target_user_id=actor then raise exception 'Cannot moderate yourself'; end if;
   if moderation_action='ban' then
     insert into public.room_bans(room_id,user_id,banned_by) values(target_room_id,target_user_id,actor)
     on conflict(room_id,user_id) do update set banned_by=excluded.banned_by,created_at=now();
   end if;
   insert into public.room_moderation(room_id,user_id,action,created_at)
   values(target_room_id,target_user_id,moderation_action,now());
 elsif moderation_action='unban' then
   delete from public.room_bans where room_id=target_room_id and user_id=target_user_id;
 elsif moderation_action='promote_admin' then
   if target_role='admin' then return true; end if;
   insert into public.room_admins(room_id,user_id,assigned_by) values(target_room_id,target_user_id,actor)
   on conflict(room_id,user_id) do nothing;
 elsif moderation_action='remove_admin' then
   delete from public.room_admins where room_id=target_room_id and user_id=target_user_id;
 elsif moderation_action='lock' then
   update public.rooms set is_locked=true where id=target_room_id;
 elsif moderation_action='unlock' then
   update public.rooms set is_locked=false where id=target_room_id;
 else raise exception 'Unsupported moderation action'; end if;
 return true;
end $$;

grant execute on function public.nan_room_member_roles(uuid,uuid[]) to authenticated;
grant execute on function public.nan_room_is_banned(uuid,uuid) to authenticated;
grant execute on function public.nan_room_check_access(uuid) to authenticated;
grant execute on function public.nan_room_moderate_member(uuid,uuid,text) to authenticated;

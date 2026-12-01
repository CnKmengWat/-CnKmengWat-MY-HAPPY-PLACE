-- NAN PARTY Admin System
-- Run this file once in Supabase SQL Editor after confirming profile_id 86658803 belongs to the app owner.
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.user_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '',
  banned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.room_moderation (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('kick','mute','unmute')),
  reason text not null default '',
  actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists room_moderation_room_user_idx on public.room_moderation(room_id,user_id,created_at desc);
alter table public.app_admins enable row level security;
alter table public.user_bans enable row level security;
alter table public.room_moderation enable row level security;

create or replace function public.nan_is_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.app_admins where user_id=auth.uid()) $$;

create or replace function public.nan_is_super_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.app_admins where user_id=auth.uid() and role='super_admin') $$;

drop policy if exists "Admins read own admin role" on public.app_admins;
create policy "Admins read own admin role" on public.app_admins for select to authenticated using (user_id=auth.uid() or public.nan_is_super_admin());
drop policy if exists "Users read own ban status" on public.user_bans;
create policy "Users read own ban status" on public.user_bans for select to authenticated using (user_id=auth.uid() or public.nan_is_admin());
drop policy if exists "Room users read moderation for themselves" on public.room_moderation;
create policy "Room users read moderation for themselves" on public.room_moderation for select to authenticated using (user_id=auth.uid() or public.nan_is_admin());

create or replace function public.nan_admin_list_users()
returns table(user_id uuid, profile_id text, display_name text, email text, role text, is_banned boolean)
language plpgsql security definer set search_path=public
as $$
begin
 if not public.nan_is_admin() then raise exception 'Admin access required'; end if;
 return query
 select p.id, p.profile_id::text, p.display_name, u.email,
        coalesce(a.role,''), exists(select 1 from public.user_bans b where b.user_id=p.id)
 from public.profiles p join auth.users u on u.id=p.id
 left join public.app_admins a on a.user_id=p.id
 order by p.display_name nulls last limit 300;
end $$;

create or replace function public.nan_admin_set_role(target_profile_id text, new_role text)
returns void language plpgsql security definer set search_path=public
as $$
declare target_id uuid;
begin
 if not public.nan_is_super_admin() then raise exception 'Super Admin access required'; end if;
 if new_role not in ('admin','') then raise exception 'Invalid role'; end if;
 select id into target_id from public.profiles where profile_id::text=target_profile_id;
 if target_id is null then raise exception 'Profile ID not found'; end if;
 if target_id=auth.uid() then raise exception 'Cannot change your own role'; end if;
 if new_role='' then delete from public.app_admins where user_id=target_id and role<>'super_admin';
 else insert into public.app_admins(user_id,role) values(target_id,'admin')
      on conflict(user_id) do update set role='admin' where public.app_admins.role<>'super_admin';
 end if;
end $$;

create or replace function public.nan_admin_set_ban(target_profile_id text, should_ban boolean, ban_reason text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare target_id uuid;
begin
 if not public.nan_is_admin() then raise exception 'Admin access required'; end if;
 select id into target_id from public.profiles where profile_id::text=target_profile_id;
 if target_id is null then raise exception 'Profile ID not found'; end if;
 if target_id=auth.uid() then raise exception 'Cannot ban yourself'; end if;
 if exists(select 1 from public.app_admins where user_id=target_id) and not public.nan_is_super_admin() then raise exception 'Only Super Admin can moderate admins'; end if;
 if should_ban then insert into public.user_bans(user_id,reason,banned_by) values(target_id,coalesce(ban_reason,''),auth.uid()) on conflict(user_id) do update set reason=excluded.reason,banned_by=auth.uid(),created_at=now();
 else delete from public.user_bans where user_id=target_id; end if;
end $$;

create or replace function public.nan_admin_room_action(target_profile_id text, target_room_id uuid, action_name text, action_reason text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare target_id uuid;
begin
 if not public.nan_is_admin() then raise exception 'Admin access required'; end if;
 if action_name not in ('kick','mute','unmute') then raise exception 'Invalid action'; end if;
 select id into target_id from public.profiles where profile_id::text=target_profile_id;
 if target_id is null then raise exception 'Profile ID not found'; end if;
 if not exists(select 1 from public.rooms where id=target_room_id) then raise exception 'Room not found'; end if;
 insert into public.room_moderation(room_id,user_id,action,reason,actor_id) values(target_room_id,target_id,action_name,coalesce(action_reason,''),auth.uid());
 if action_name='kick' then delete from public.room_members where room_id=target_room_id and user_id=target_id; end if;
end $$;

create or replace function public.nan_check_my_ban()
returns table(is_banned boolean, reason text)
language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.user_bans where user_id=auth.uid()),
coalesce((select b.reason from public.user_bans b where b.user_id=auth.uid()),'') $$;

grant execute on function public.nan_is_admin() to authenticated;
grant execute on function public.nan_is_super_admin() to authenticated;
grant execute on function public.nan_admin_list_users() to authenticated;
grant execute on function public.nan_admin_set_role(text,text) to authenticated;
grant execute on function public.nan_admin_set_ban(text,boolean,text) to authenticated;
grant execute on function public.nan_admin_room_action(text,uuid,text,text) to authenticated;
grant execute on function public.nan_check_my_ban() to authenticated;

-- Seed the owner account using the known 8-digit profile ID, never an email or client-side flag.
do $$
declare owner_id uuid;
begin
 select id into owner_id from public.profiles where profile_id::text='86658803';
 if owner_id is null then raise exception 'Owner profile ID 86658803 was not found. Create/login to the owner account and ensure its profile row exists, then rerun this seed block.'; end if;
 insert into public.app_admins(user_id,role) values(owner_id,'super_admin')
 on conflict(user_id) do update set role='super_admin';
end $$;

-- Enable realtime delivery for Kick/Mute actions. Safe to rerun.
do $$
begin
 if not exists (
  select 1 from pg_publication_tables
  where pubname='supabase_realtime' and schemaname='public' and tablename='room_moderation'
 ) then
  alter publication supabase_realtime add table public.room_moderation;
 end if;
end $$;

do $$
begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='user_bans') then
  alter publication supabase_realtime add table public.user_bans;
 end if;
end $$;


-- Return verified OWNER / ADMIN / MEMBER badges for people currently in a room.
create or replace function public.nan_room_member_roles(target_room_id uuid, member_ids uuid[])
returns table(user_id uuid, role text)
language plpgsql security definer set search_path=public
as $$
declare room_host uuid;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select host_id into room_host from public.rooms where id=target_room_id;
 if room_host is null then raise exception 'Room not found'; end if;
 if auth.uid()<>room_host and not exists(
   select 1 from public.room_members rm where rm.room_id=target_room_id and rm.user_id=auth.uid()
 ) then raise exception 'Room membership required'; end if;
 return query
 select p.id,
   case when p.id=room_host then 'owner'
        when exists(select 1 from public.app_admins a where a.user_id=p.id) then 'admin'
        else 'member' end
 from public.profiles p
 where p.id=any(coalesce(member_ids,'{}'::uuid[]));
end $$;
grant execute on function public.nan_room_member_roles(uuid,uuid[]) to authenticated;

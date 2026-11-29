-- NAN PARTY: Room creation and membership
create table if not exists public.rooms (
 id uuid primary key default gen_random_uuid(),
 host_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 60),
 topic text default '',
 room_type text not null default 'Public' check (room_type in ('Public','Private')),
 created_at timestamptz not null default now()
);
create table if not exists public.room_members (
 room_id uuid not null references public.rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 joined_at timestamptz not null default now(),
 primary key (room_id,user_id)
);
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
drop policy if exists "Rooms are viewable by everyone" on public.rooms;
create policy "Rooms are viewable by everyone" on public.rooms for select using (room_type='Public' or auth.uid()=host_id);
drop policy if exists "Users create their own rooms" on public.rooms;
create policy "Users create their own rooms" on public.rooms for insert to authenticated with check (auth.uid()=host_id);
drop policy if exists "Hosts delete their rooms" on public.rooms;
create policy "Hosts delete their rooms" on public.rooms for delete to authenticated using (auth.uid()=host_id);
drop policy if exists "Room members visible to authenticated users" on public.room_members;
create policy "Room members visible to authenticated users" on public.room_members for select to authenticated using (true);
drop policy if exists "Users join as themselves" on public.room_members;
create policy "Users join as themselves" on public.room_members for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users leave as themselves" on public.room_members;
create policy "Users leave as themselves" on public.room_members for delete to authenticated using (auth.uid()=user_id);

-- Enforce one Party Room per account (host).
create unique index if not exists rooms_one_room_per_host
 on public.rooms (host_id);

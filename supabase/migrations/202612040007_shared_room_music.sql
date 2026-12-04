-- Shared YouTube playback state for each NANORA Party Room.
create table if not exists public.room_music_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null default 'YouTube Music',
  is_playing boolean not null default false,
  position_seconds double precision not null default 0 check (position_seconds >= 0),
  started_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.room_music_state enable row level security;
grant select, insert, update on public.room_music_state to authenticated;

drop policy if exists "Room members can read shared music" on public.room_music_state;
create policy "Room members can read shared music"
on public.room_music_state for select to authenticated
using (
  exists (
    select 1 from public.room_members rm
    where rm.room_id = room_music_state.room_id
      and rm.user_id = auth.uid()
  )
  or exists (
    select 1 from public.rooms r
    where r.id = room_music_state.room_id
      and r.host_id = auth.uid()
  )
);

drop policy if exists "Room owner can start shared music" on public.room_music_state;
create policy "Room owner can start shared music"
on public.room_music_state for insert to authenticated
with check (
  updated_by = auth.uid()
  and exists (
    select 1 from public.rooms r
    where r.id = room_music_state.room_id
      and r.host_id = auth.uid()
  )
);

drop policy if exists "Room owner can control shared music" on public.room_music_state;
create policy "Room owner can control shared music"
on public.room_music_state for update to authenticated
using (
  exists (
    select 1 from public.rooms r
    where r.id = room_music_state.room_id
      and r.host_id = auth.uid()
  )
)
with check (
  updated_by = auth.uid()
  and exists (
    select 1 from public.rooms r
    where r.id = room_music_state.room_id
      and r.host_id = auth.uid()
  )
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_music_state'
  ) then
    alter publication supabase_realtime add table public.room_music_state;
  end if;
end $$;

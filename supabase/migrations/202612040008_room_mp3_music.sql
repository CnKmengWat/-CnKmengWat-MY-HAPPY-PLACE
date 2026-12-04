-- Enable MP3 uploads and synchronized playback in Party Rooms.
alter table public.room_music_state alter column video_id drop not null;
alter table public.room_music_state drop constraint if exists room_music_state_video_id_check;
alter table public.room_music_state add column if not exists audio_url text;
alter table public.room_music_state add constraint room_music_state_source_check check ((video_id is not null and audio_url is null) or (video_id is null and audio_url is not null));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('room-music','room-music',true,20971520,array['audio/mpeg']) on conflict (id) do update set public=true,file_size_limit=20971520,allowed_mime_types=array['audio/mpeg'];
drop policy if exists "Room members can read MP3 music" on storage.objects;
create policy "Room members can read MP3 music" on storage.objects for select to authenticated using (bucket_id='room-music' and exists(select 1 from public.room_members rm where rm.room_id::text=split_part(name,'/',1) and rm.user_id=auth.uid()));
drop policy if exists "Room owner can upload MP3 music" on storage.objects;
create policy "Room owner can upload MP3 music" on storage.objects for insert to authenticated with check (bucket_id='room-music' and exists(select 1 from public.rooms r where r.id::text=split_part(name,'/',1) and r.host_id=auth.uid()));
drop policy if exists "Room owner can delete MP3 music" on storage.objects;
create policy "Room owner can delete MP3 music" on storage.objects for delete to authenticated using (bucket_id='room-music' and exists(select 1 from public.rooms r where r.id::text=split_part(name,'/',1) and r.host_id=auth.uid()));

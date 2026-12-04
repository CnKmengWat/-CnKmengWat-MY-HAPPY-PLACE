-- Let any seated room member add shared music (UI verifies an occupied seat).
drop policy if exists "Room owner can start shared music" on public.room_music_state;
drop policy if exists "Room owner can control shared music" on public.room_music_state;
create policy "Room members can start shared music"
on public.room_music_state for insert to authenticated
with check (
 updated_by = auth.uid()
 and exists (select 1 from public.room_members rm where rm.room_id = room_music_state.room_id and rm.user_id = auth.uid())
);
create policy "Room members can control shared music"
on public.room_music_state for update to authenticated
using (
 exists (select 1 from public.room_members rm where rm.room_id = room_music_state.room_id and rm.user_id = auth.uid())
)
with check (
 updated_by = auth.uid()
 and exists (select 1 from public.room_members rm where rm.room_id = room_music_state.room_id and rm.user_id = auth.uid())
);

drop policy if exists "Room owner can upload MP3 music" on storage.objects;
drop policy if exists "Room owner can delete MP3 music" on storage.objects;
create policy "Room members can upload MP3 music"
on storage.objects for insert to authenticated
with check (
 bucket_id='room-music'
 and exists (select 1 from public.room_members rm where rm.room_id::text=split_part(name,'/',1) and rm.user_id=auth.uid())
);
create policy "Room members can delete MP3 music"
on storage.objects for delete to authenticated
using (
 bucket_id='room-music'
 and exists (select 1 from public.room_members rm where rm.room_id::text=split_part(name,'/',1) and rm.user_id=auth.uid())
);

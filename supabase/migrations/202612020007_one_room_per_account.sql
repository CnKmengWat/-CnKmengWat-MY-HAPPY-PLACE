-- Enforce one owned Party Room per account at the database level.
-- The app checks before creating; this unique index closes concurrent-request races.
create unique index if not exists rooms_one_room_per_host_idx
  on public.rooms (host_id)
  where host_id is not null;

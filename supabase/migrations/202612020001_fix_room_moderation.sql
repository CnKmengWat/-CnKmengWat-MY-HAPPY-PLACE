-- NANORA: ensure Room Ban can be recorded and delivered to the target participant.
-- Run once in Supabase SQL Editor. Safe to rerun.
alter table public.room_moderation
  drop constraint if exists room_moderation_action_check;

alter table public.room_moderation
  add constraint room_moderation_action_check
  check (action in ('kick','mute','unmute','ban'));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='room_moderation'
  ) then
    alter publication supabase_realtime add table public.room_moderation;
  end if;
end $$;

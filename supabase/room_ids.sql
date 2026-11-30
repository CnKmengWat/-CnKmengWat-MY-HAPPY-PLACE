-- NAN PARTY stable 8-digit ROOM IDs
-- Run once in Supabase Dashboard > SQL Editor.
alter table public.rooms add column if not exists room_code text;

-- Reserve Nan's fixed ROOM ID.
update public.rooms r
set room_code = '86658803'
from auth.users u
where r.host_id = u.id
  and lower(u.email) = 'lonjamnan050@gmail.com';

-- Give every existing room a permanent random 8-digit code.
do $$
declare
  room_row record;
  candidate text;
begin
  for room_row in select id from public.rooms where room_code is null loop
    loop
      candidate := lpad((floor(random() * 90000000)::bigint + 10000000)::text, 8, '0');
      exit when not exists (select 1 from public.rooms where room_code = candidate);
    end loop;
    update public.rooms set room_code = candidate where id = room_row.id;
  end loop;
end $$;

create unique index if not exists rooms_room_code_unique
on public.rooms (room_code);

alter table public.rooms alter column room_code set not null;

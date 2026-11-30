-- NAN PARTY stable 8-digit ROOM IDs
-- Safe repair for duplicate ROOM IDs: keep the newest Nan room as 86658803,
-- then assign unique random codes to all other rooms.
alter table public.rooms add column if not exists room_code text;

-- Keep exactly one Nan room on the reserved code.
with nan_rooms as (
  select r.id,
         row_number() over (order by r.created_at desc nulls last, r.id desc) as rn
  from public.rooms r
  join auth.users u on u.id = r.host_id
  where lower(u.email) = 'lonjamnan050@gmail.com'
)
update public.rooms r
set room_code = null
from nan_rooms n
where r.id = n.id and n.rn > 1;

-- Repair any other duplicate values while preserving one row per code.
with ranked_codes as (
  select id,
         row_number() over (
           partition by room_code
           order by created_at desc nulls last, id desc
         ) as rn
  from public.rooms
  where room_code is not null
)
update public.rooms r
set room_code = null
from ranked_codes d
where r.id = d.id and d.rn > 1;

-- Assign permanent unique random 8-digit codes to rooms still missing one.
do $$
declare
  room_row record;
  candidate text;
begin
  for room_row in select id from public.rooms where room_code is null loop
    loop
      candidate := (floor(random() * 90000000)::bigint + 10000000)::text;
      exit when not exists (
        select 1 from public.rooms where room_code = candidate
      );
    end loop;
    update public.rooms set room_code = candidate where id = room_row.id;
  end loop;
end $$;

create unique index if not exists rooms_room_code_unique
on public.rooms (room_code);

alter table public.rooms alter column room_code set not null;

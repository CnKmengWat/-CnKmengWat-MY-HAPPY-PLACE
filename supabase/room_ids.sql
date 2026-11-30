-- NAN PARTY stable 8-digit ROOM IDs
-- Keep the newest room owned by Nan on reserved code 86658803.
-- Give every other room a unique random 8-digit code.
alter table public.rooms add column if not exists room_code text;

-- Always set the newest Nan room to 86658803, even if an earlier
-- migration attempt was rolled back. Clear codes from Nan's older rooms.
with nan_rooms as (
  select r.id,
         row_number() over (order by r.created_at desc nulls last, r.id desc) as rn
  from public.rooms r
  join auth.users u on u.id = r.host_id
  where lower(u.email) = 'lonjamnan050@gmail.com'
)
update public.rooms r
set room_code = case when n.rn = 1 then '86658803' else null end
from nan_rooms n
where r.id = n.id;

-- Reserve 86658803 exclusively for Nan's account.
update public.rooms r
set room_code = null
where r.room_code = '86658803'
  and not exists (
    select 1
    from auth.users u
    where u.id = r.host_id
      and lower(u.email) = 'lonjamnan050@gmail.com'
  );

-- Repair any remaining duplicate values, preserving one row per code.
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

-- NANORA Party Level: persistent room XP from time in-room and diamond gifts.
-- Level thresholds: 50,000 XP per level, maximum Lv.10.
create table if not exists public.room_party_levels (
 room_id uuid primary key references public.rooms(id) on delete cascade,
 total_experience bigint not null default 0 check(total_experience>=0),
 updated_at timestamptz not null default now()
);
create table if not exists public.room_party_level_contributions (
 room_id uuid not null references public.rooms(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 activity_date date not null default (now() at time zone 'Asia/Phnom_Penh')::date,
 time_experience integer not null default 0,
 diamond_spent integer not null default 0,
 last_time_award_at timestamptz,
 primary key(room_id,user_id,activity_date),
 check(time_experience between 0 and 4000),
 check(diamond_spent between 0 and 36000)
);
alter table public.room_party_levels enable row level security;
alter table public.room_party_level_contributions enable row level security;
drop policy if exists "Room members read Party Level" on public.room_party_levels;
create policy "Room members read Party Level" on public.room_party_levels for select to authenticated
 using(exists(select 1 from public.room_members rm where rm.room_id=room_party_levels.room_id and rm.user_id=auth.uid()));
drop policy if exists "Users read own Party Level contribution" on public.room_party_level_contributions;
create policy "Users read own Party Level contribution" on public.room_party_level_contributions for select to authenticated using(user_id=auth.uid());
grant select on public.room_party_levels,public.room_party_level_contributions to authenticated;

create or replace function public.nan_party_level_get(target_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_total bigint:=0; v_time integer:=0; v_diamonds integer:=0; v_level integer; v_inside bigint;
begin
 if v_user is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.room_members where room_id=target_room_id and user_id=v_user) then raise exception 'You are not in this room'; end if;
 select total_experience into v_total from public.room_party_levels where room_id=target_room_id;
 v_total:=coalesce(v_total,0); v_level:=least(10,(v_total/50000)::integer+1); v_inside:=case when v_level>=10 then 50000 else mod(v_total,50000) end;
 select time_experience,diamond_spent into v_time,v_diamonds from public.room_party_level_contributions
 where room_id=target_room_id and user_id=v_user and activity_date=(now() at time zone 'Asia/Phnom_Penh')::date;
 return jsonb_build_object('total_experience',v_total,'level',v_level,'level_experience',v_inside,
  'experience_remaining',case when v_level>=10 then 0 else 50000-v_inside end,
  'time_experience_today',coalesce(v_time,0),'diamond_spent_today',coalesce(v_diamonds,0));
end $$;
revoke all on function public.nan_party_level_get(uuid) from public;
grant execute on function public.nan_party_level_get(uuid) to authenticated;

create or replace function public.nan_party_level_add_time(target_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_today date:=(now() at time zone 'Asia/Phnom_Penh')::date;
 v_last timestamptz; v_time integer; v_award integer:=0; v_total bigint; v_level integer;
begin
 if v_user is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.room_members where room_id=target_room_id and user_id=v_user) then raise exception 'You are not in this room'; end if;
 insert into public.room_party_level_contributions(room_id,user_id,activity_date,last_time_award_at)
 values(target_room_id,v_user,v_today,now()-interval '5 minutes') on conflict do nothing;
 select last_time_award_at,time_experience into v_last,v_time from public.room_party_level_contributions
 where room_id=target_room_id and user_id=v_user and activity_date=v_today for update;
 if v_time<4000 and v_last<=now()-interval '5 minutes' then
  v_award:=least(5,4000-v_time);
  update public.room_party_level_contributions set time_experience=time_experience+v_award,last_time_award_at=now()
   where room_id=target_room_id and user_id=v_user and activity_date=v_today;
  insert into public.room_party_levels(room_id,total_experience) values(target_room_id,v_award)
   on conflict(room_id) do update set total_experience=room_party_levels.total_experience+excluded.total_experience,updated_at=now();
 else
  update public.room_party_level_contributions set last_time_award_at=case when v_time>=4000 then last_time_award_at else now() end
   where room_id=target_room_id and user_id=v_user and activity_date=v_today;
 end if;
 select total_experience into v_total from public.room_party_levels where room_id=target_room_id;
 v_total:=coalesce(v_total,0);v_level:=least(10,(v_total/50000)::integer+1);
 return jsonb_build_object('awarded',v_award,'total_experience',v_total,'level',v_level);
end $$;
revoke all on function public.nan_party_level_add_time(uuid) from public;
grant execute on function public.nan_party_level_add_time(uuid) to authenticated;

create or replace function public.nan_party_level_gift_xp()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_today date:=(now() at time zone 'Asia/Phnom_Penh')::date; v_spent integer; v_award integer; v_eligible integer;
begin
 insert into public.room_party_level_contributions(room_id,user_id,activity_date)
 values(new.room_id,new.sender_id,v_today) on conflict do nothing;
 select diamond_spent into v_spent from public.room_party_level_contributions
 where room_id=new.room_id and user_id=new.sender_id and activity_date=v_today for update;
 v_eligible:=least(greatest(0,36000-v_spent),new.total_price::integer);
 v_award:=floor((v_spent+v_eligible)/10.0)::integer-floor(v_spent/10.0)::integer;
 update public.room_party_level_contributions set diamond_spent=diamond_spent+v_eligible
 where room_id=new.room_id and user_id=new.sender_id and activity_date=v_today;
 if v_award>0 then
  insert into public.room_party_levels(room_id,total_experience) values(new.room_id,v_award)
   on conflict(room_id) do update set total_experience=room_party_levels.total_experience+excluded.total_experience,updated_at=now();
 end if;
 return new;
end $$;
drop trigger if exists room_party_level_gift_xp on public.room_gifts;
create trigger room_party_level_gift_xp after insert on public.room_gifts
for each row execute function public.nan_party_level_gift_xp();

do $$ begin
 alter publication supabase_realtime add table public.room_party_levels;
exception when duplicate_object then null;
end $$;

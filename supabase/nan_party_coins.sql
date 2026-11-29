-- NAN PARTY virtual game coins (non-cash, non-transferable)
create table if not exists public.coin_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance bigint not null default 100 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.coin_game_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  room_id text,
  multiplier integer not null check (multiplier in (3,10,4,20,60,75)),
  stake bigint not null check (stake > 0),
  won boolean not null,
  coin_change bigint not null,
  balance_after bigint not null,
  created_at timestamptz not null default now()
);

alter table public.coin_wallets enable row level security;
alter table public.coin_game_history enable row level security;

drop policy if exists "Users can read own coin wallet" on public.coin_wallets;
create policy "Users can read own coin wallet" on public.coin_wallets
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can read own coin history" on public.coin_game_history;
create policy "Users can read own coin history" on public.coin_game_history
  for select to authenticated using (auth.uid() = user_id);

-- Give each existing account 100 free virtual coins; new accounts receive them here too.
insert into public.coin_wallets(user_id, balance)
select id, 100 from auth.users
on conflict (user_id) do nothing;

create or replace function public.nan_party_play_coin_game(
  p_multiplier integer,
  p_room_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_balance bigint;
  v_stake bigint;
  v_won boolean;
  v_change bigint;
  v_after bigint;
  v_roll integer;
  v_name text;
  v_avatar text;
begin
  if v_uid is null then
    raise exception 'សូម Login មុនលេង';
  end if;
  if p_multiplier not in (3,10,4,20,60,75) then
    raise exception 'មេគុណល្បែងមិនត្រឹមត្រូវ';
  end if;

  insert into public.coin_wallets(user_id, balance)
  values (v_uid, 100)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.coin_wallets
  where user_id = v_uid
  for update;

  v_stake := p_multiplier;
  if v_balance < v_stake then
    raise exception 'កាក់មិនគ្រប់គ្រាន់។ ត្រូវការ % កាក់', v_stake;
  end if;

  v_roll := floor(random() * 100)::integer + 1;
  v_won := v_roll <= 35;
  v_change := case when v_won then v_stake else -v_stake end;
  v_after := v_balance + v_change;

  update public.coin_wallets
  set balance = v_after, updated_at = now()
  where user_id = v_uid;

  insert into public.coin_game_history(user_id, room_id, multiplier, stake, won, coin_change, balance_after)
  values (v_uid, p_room_id, p_multiplier, v_stake, v_won, v_change, v_after);

  select coalesce(display_name, 'NAN Friend'), avatar_url
  into v_name, v_avatar
  from public.profiles where id = v_uid;

  return jsonb_build_object(
    'user_id', v_uid,
    'display_name', coalesce(v_name, 'NAN Friend'),
    'avatar_url', v_avatar,
    'multiplier', p_multiplier,
    'stake', v_stake,
    'won', v_won,
    'coin_change', v_change,
    'balance', v_after,
    'roll', v_roll,
    'room_id', p_room_id
  );
end;
$$;

revoke all on function public.nan_party_play_coin_game(integer, text) from public;
grant execute on function public.nan_party_play_coin_game(integer, text) to authenticated;
grant select on public.coin_wallets, public.coin_game_history to authenticated;

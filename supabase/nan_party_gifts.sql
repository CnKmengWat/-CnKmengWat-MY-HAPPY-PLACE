-- NANORA real room gifts. Run once in Supabase SQL Editor.
-- Gift cost is validated on the server; the sender's existing coin_wallets balance is used as 💎.
create table if not exists public.room_gifts (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  gift_id text not null,
  gift_name text not null,
  gift_icon text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price bigint not null check (unit_price > 0),
  total_price bigint not null check (total_price > 0),
  created_at timestamptz not null default now()
);
create index if not exists room_gifts_room_created_idx on public.room_gifts(room_id,created_at desc);
alter table public.room_gifts enable row level security;
drop policy if exists "Room members can read room gifts" on public.room_gifts;
create policy "Room members can read room gifts" on public.room_gifts for select to authenticated
using (
  sender_id=auth.uid() or recipient_id=auth.uid()
  or exists(select 1 from public.room_members rm where rm.room_id=room_gifts.room_id and rm.user_id=auth.uid())
);
grant select on public.room_gifts to authenticated;
grant usage,select on sequence public.room_gifts_id_seq to authenticated;

create or replace function public.nan_party_send_gift(
 p_room_id uuid,
 p_recipient_id uuid,
 p_gift_id text,
 p_quantity integer default 1
) returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
 v_sender uuid:=auth.uid();
 v_price bigint;
 v_name text;
 v_icon text;
 v_total bigint;
 v_balance bigint;
 v_gift_id bigint;
begin
 if v_sender is null then raise exception 'សូម Login មុនផ្ញើ Gift'; end if;
 if p_recipient_id is null or p_recipient_id=v_sender then raise exception 'សូមជ្រើសរើសសមាជិកផ្សេងទៀត'; end if;
 if p_quantity is null or p_quantity<1 or p_quantity>99 then raise exception 'ចំនួន Gift មិនត្រឹមត្រូវ'; end if;
 if not exists(select 1 from public.room_members where room_id=p_room_id and user_id=v_sender) then raise exception 'អ្នកមិននៅក្នុង Room នេះទេ'; end if;
 if not exists(select 1 from public.room_members where room_id=p_room_id and user_id=p_recipient_id) then raise exception 'អ្នកទទួលមិននៅក្នុង Room នេះទេ'; end if;

 select price,gift_name,gift_icon into v_price,v_name,v_icon from (values
  ('like',1::bigint,'Like','👍'),
  ('pinwheel',129,'Pinwheel','🎡'),
  ('lotus',399,'Lotus','🪷'),
  ('bouquet',29,'Bouquet','💐'),
  ('bugatti',15992,'Bugatti','🏎️'),
  ('cannon',1999,'Celebration','🎉'),
  ('fireworks',999,'Fireworks','🎆'),
  ('key',1999,'Golden Key','🗝️'),
  ('rose',199,'Golden Rose','🌹'),
  ('cats',999,'Love Cats','😻'),
  ('bear',199,'Bear','🧸'),
  ('sparkles',1592,'Fireworks','🎇'),
  ('noodle',199,'Noodle','🍜'),
  ('poop',9,'Poop','💩'),
  ('coffee',9,'Coffee','☕'),
  ('milktea',29,'Milk Tea','🧋'),
  ('num-ansom',299,'នំអន្សមចេក','🍌'),
  ('num-kom',299,'នំគម','🥮'),
  ('num-tnot',399,'នំត្នោត','🍮'),
  ('num-akor',399,'នំអាកោ','🍡'),
  ('num-chak-chol',499,'នំចាក់ចុល','🍰'),
  ('num-kong',399,'នំកង','🍩'),
  ('num-kroch',399,'នំក្រូច','🍘'),
  ('num-chek-chien',299,'នំចេកចៀន','🍌'),
  ('num-sleuk-tey',399,'នំស្លឹកតយ','🍃'),
  ('num-lapov',499,'នំល្ពៅ','🎃'),
  ('chan-srak',499,'ចានស្រាក់','🍱'),
  ('ring',299,'Love Ring','💍'),
  ('toy',99,'Toy','🪀'),
  ('souvenir',199,'Souvenir','🎁'),
  ('crown',999,'Privilege','👑')
 ) as catalog(id,price,gift_name,gift_icon) where id=p_gift_id;
 if v_price is null then raise exception 'Gift មិនត្រឹមត្រូវ'; end if;
 v_total:=v_price*p_quantity;

 insert into public.coin_wallets(user_id,balance) values(v_sender,100) on conflict(user_id) do nothing;
 select balance into v_balance from public.coin_wallets where user_id=v_sender for update;
 if v_balance<v_total then raise exception '💎 មិនគ្រប់គ្រាន់។ ត្រូវការ %',v_total; end if;
 update public.coin_wallets set balance=balance-v_total,updated_at=now() where user_id=v_sender returning balance into v_balance;

 insert into public.room_gifts(room_id,sender_id,recipient_id,gift_id,gift_name,gift_icon,quantity,unit_price,total_price)
 values(p_room_id,v_sender,p_recipient_id,p_gift_id,v_name,v_icon,p_quantity,v_price,v_total)
 returning id into v_gift_id;

 return jsonb_build_object('success',true,'gift_record_id',v_gift_id,'balance',v_balance,'total_price',v_total,
  'gift_id',p_gift_id,'gift_name',v_name,'gift_icon',v_icon,'quantity',p_quantity,'recipient_id',p_recipient_id);
end $$;
revoke all on function public.nan_party_send_gift(uuid,uuid,text,integer) from public;
grant execute on function public.nan_party_send_gift(uuid,uuid,text,integer) to authenticated;

do $$
begin
 alter publication supabase_realtime add table public.room_gifts;
exception when duplicate_object then null;
end $$;

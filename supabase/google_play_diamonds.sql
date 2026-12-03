-- NAN PARTY Google Play consumable diamond purchases.
-- Run this once in Supabase SQL Editor before enabling the Edge Function.

create table if not exists public.google_play_diamond_purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_token text not null unique,
  product_id text not null,
  diamonds bigint not null check (diamonds > 0),
  order_id text,
  purchase_time timestamptz,
  created_at timestamptz not null default now()
);

alter table public.google_play_diamond_purchases enable row level security;
revoke all on public.google_play_diamond_purchases from anon, authenticated;

create or replace function public.nan_party_credit_google_play_diamonds(
  p_user_id uuid,
  p_purchase_token text,
  p_product_id text,
  p_diamonds bigint,
  p_order_id text default null,
  p_purchase_time timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted_id bigint;
  v_existing public.google_play_diamond_purchases%rowtype;
  v_balance bigint;
begin
  if p_user_id is null or p_purchase_token is null or length(p_purchase_token) < 10 then
    raise exception 'Invalid purchase details';
  end if;
  if p_diamonds not in (540,1090,3290,7690,38490,93490,274990) then
    raise exception 'Invalid diamond package';
  end if;

  insert into public.google_play_diamond_purchases
    (user_id, purchase_token, product_id, diamonds, order_id, purchase_time)
  values
    (p_user_id, p_purchase_token, p_product_id, p_diamonds, p_order_id, p_purchase_time)
  on conflict (purchase_token) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    select * into v_existing
    from public.google_play_diamond_purchases
    where purchase_token = p_purchase_token;

    if v_existing.user_id <> p_user_id
      or v_existing.product_id <> p_product_id
      or v_existing.diamonds <> p_diamonds then
      raise exception 'Purchase token has already been used';
    end if;

    select balance into v_balance
    from public.coin_wallets
    where user_id = p_user_id;

    return jsonb_build_object(
      'success', true,
      'already_credited', true,
      'diamonds', v_existing.diamonds,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  insert into public.coin_wallets(user_id, balance)
  values (p_user_id, 100)
  on conflict (user_id) do nothing;

  update public.coin_wallets
  set balance = balance + p_diamonds, updated_at = now()
  where user_id = p_user_id
  returning balance into v_balance;

  return jsonb_build_object(
    'success', true,
    'already_credited', false,
    'diamonds', p_diamonds,
    'balance', v_balance
  );
end;
$$;

revoke all on function public.nan_party_credit_google_play_diamonds(uuid,text,text,bigint,text,timestamptz) from public, anon, authenticated;
grant execute on function public.nan_party_credit_google_play_diamonds(uuid,text,text,bigint,text,timestamptz) to service_role;

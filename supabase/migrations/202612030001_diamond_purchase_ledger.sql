-- NAN PARTY Google Play purchase ledger and server-only Diamond crediting.
-- Run this migration in Supabase SQL Editor before enabling any real purchases.
-- The Google Play purchase token must be verified by a trusted server/Edge Function
-- before calling nan_party_credit_verified_purchase. Never call it from the browser.

create table if not exists public.diamond_purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete restrict,
  product_id text not null,
  order_id text,
  purchase_token_hash text not null unique,
  base_diamonds bigint not null check (base_diamonds > 0),
  bonus_diamonds bigint not null check (bonus_diamonds >= 0),
  total_diamonds bigint not null check (total_diamonds = base_diamonds + bonus_diamonds),
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists diamond_purchases_user_created_idx
  on public.diamond_purchases(user_id, created_at desc);

alter table public.diamond_purchases enable row level security;

drop policy if exists "Users can read own Diamond purchases" on public.diamond_purchases;
create policy "Users can read own Diamond purchases"
  on public.diamond_purchases for select to authenticated
  using (auth.uid() = user_id);

grant select on public.diamond_purchases to authenticated;
revoke insert, update, delete on public.diamond_purchases from anon, authenticated;

create or replace function public.nan_party_credit_verified_purchase(
  p_user_id uuid,
  p_product_id text,
  p_purchase_token_hash text,
  p_order_id text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_base bigint;
  v_bonus bigint;
  v_total bigint;
  v_balance bigint;
  v_purchase_id bigint;
begin
  if p_user_id is null or p_purchase_token_hash is null
     or length(p_purchase_token_hash) < 32 then
    raise exception 'Invalid verified purchase data';
  end if;

  select base_diamonds, bonus_diamonds
    into v_base, v_bonus
  from (values
    ('diamond_1000', 1000::bigint, 369::bigint),
    ('diamond_6000', 6000::bigint, 858::bigint),
    ('diamond_13000', 13000::bigint, 2180::bigint),
    ('diamond_28000', 28000::bigint, 5900::bigint)
  ) as catalog(product_id, base_diamonds, bonus_diamonds)
  where catalog.product_id = p_product_id;

  if v_base is null then
    raise exception 'Unknown Diamond product';
  end if;
  v_total := v_base + v_bonus;

  -- Unique purchase token hash prevents replay/double credit.
  insert into public.diamond_purchases(
    user_id, product_id, order_id, purchase_token_hash,
    base_diamonds, bonus_diamonds, total_diamonds
  ) values (
    p_user_id, p_product_id, p_order_id, p_purchase_token_hash,
    v_base, v_bonus, v_total
  )
  on conflict (purchase_token_hash) do nothing
  returning id into v_purchase_id;

  if v_purchase_id is null then
    return jsonb_build_object('success', false, 'already_processed', true);
  end if;

  -- Keep the existing coin_wallets table so current Gift spending keeps working.
  insert into public.coin_wallets(user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.coin_wallets
    set balance = balance + v_total, updated_at = now()
    where user_id = p_user_id
    returning balance into v_balance;

  return jsonb_build_object(
    'success', true,
    'purchase_id', v_purchase_id,
    'base_diamonds', v_base,
    'bonus_diamonds', v_bonus,
    'total_diamonds', v_total,
    'balance', v_balance
  );
end;
$$;

revoke all on function public.nan_party_credit_verified_purchase(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.nan_party_credit_verified_purchase(uuid, text, text, text)
  to service_role;

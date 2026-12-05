-- NAN PARTY profile actions: persistent blocks and user reports
create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks(blocked_id, blocker_id);
alter table public.user_blocks enable row level security;
drop policy if exists "Users manage their own blocks" on public.user_blocks;
create policy "Users manage their own blocks" on public.user_blocks for all to authenticated
 using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

grant select, insert, delete on public.user_blocks to authenticated;

create table if not exists public.user_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  constraint user_reports_no_self check (reporter_id <> reported_id)
);
create index if not exists user_reports_status_created_idx on public.user_reports(status, created_at desc);
alter table public.user_reports enable row level security;
drop policy if exists "Users submit reports" on public.user_reports;
create policy "Users submit reports" on public.user_reports for insert to authenticated
 with check (reporter_id = auth.uid() and reported_id <> auth.uid());
drop policy if exists "Admins review user reports" on public.user_reports;
create policy "Admins review user reports" on public.user_reports for select to authenticated
 using (public.nan_is_admin());
grant insert on public.user_reports to authenticated;
grant select on public.user_reports to authenticated;

-- Enforce blocks at database level, including already-open direct conversations.
create or replace function public.nan_reject_blocked_direct_message()
returns trigger language plpgsql security definer set search_path=public
as $$
declare first_user uuid; second_user uuid;
begin
 select user_one, user_two into first_user, second_user
 from public.direct_conversations where id = new.conversation_id;
 if first_user is null or second_user is null then raise exception 'Conversation not found'; end if;
 if exists (
   select 1 from public.user_blocks b
   where (b.blocker_id = first_user and b.blocked_id = second_user)
      or (b.blocker_id = second_user and b.blocked_id = first_user)
 ) then raise exception 'Private messages are disabled because one user blocked the other'; end if;
 return new;
end;
$$;
drop trigger if exists nan_guard_blocked_direct_message on public.direct_messages;
create trigger nan_guard_blocked_direct_message before insert on public.direct_messages
for each row execute function public.nan_reject_blocked_direct_message();

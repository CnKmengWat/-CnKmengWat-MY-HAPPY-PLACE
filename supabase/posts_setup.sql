-- NAN PARTY: real social posts, likes, follows and post image storage
-- Run this entire file once in Supabase Dashboard > SQL Editor > New query.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 2000),
  image_url text,
  created_at timestamptz not null default now(),
  constraint posts_content_or_image check (char_length(trim(content)) > 0 or image_url is not null)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_user_id_idx on public.posts (user_id);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_likes_user_id_idx on public.post_likes (user_id);

create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint user_follows_no_self check (follower_id <> following_id)
);
create index if not exists user_follows_following_idx on public.user_follows (following_id);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.user_follows enable row level security;

drop policy if exists "Posts readable by signed-in users" on public.posts;
create policy "Posts readable by signed-in users" on public.posts
  for select to authenticated using (true);
drop policy if exists "Users can create own posts" on public.posts;
create policy "Users can create own posts" on public.posts
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own posts" on public.posts;
create policy "Users can update own posts" on public.posts
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own posts" on public.posts;
create policy "Users can delete own posts" on public.posts
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Post likes readable by signed-in users" on public.post_likes;
create policy "Post likes readable by signed-in users" on public.post_likes
  for select to authenticated using (true);
drop policy if exists "Users can like posts" on public.post_likes;
create policy "Users can like posts" on public.post_likes
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can remove own likes" on public.post_likes;
create policy "Users can remove own likes" on public.post_likes
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Follows readable by signed-in users" on public.user_follows;
create policy "Follows readable by signed-in users" on public.user_follows
  for select to authenticated using (true);
drop policy if exists "Users can follow others" on public.user_follows;
create policy "Users can follow others" on public.user_follows
  for insert to authenticated with check (auth.uid() = follower_id and follower_id <> following_id);
drop policy if exists "Users can unfollow others" on public.user_follows;
create policy "Users can unfollow others" on public.user_follows
  for delete to authenticated using (auth.uid() = follower_id);

-- Public bucket for post photos. Uploads must be inside the uploader's own UID folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Post images are publicly readable" on storage.objects;
create policy "Post images are publicly readable" on storage.objects
  for select using (bucket_id = 'post-media');
drop policy if exists "Users upload own post images" on storage.objects;
create policy "Users upload own post images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Users delete own post images" on storage.objects;
create policy "Users delete own post images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Add posts to Realtime only if it is not already published.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'posts'
  ) then
    alter publication supabase_realtime add table public.posts;
  end if;
end $$;

create table if not exists public.heirs_connect_page_posts(
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.heirs_connect_pages(id) on delete cascade,
  author_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
  body text,
  media_url text,
  media_type text check(media_type in ('image','video')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(nullif(trim(coalesce(body,'')),'') is not null or media_url is not null)
);
create index if not exists heirs_connect_page_posts_page_created_idx
  on public.heirs_connect_page_posts(page_id,created_at desc);
create index if not exists heirs_connect_page_posts_author_idx
  on public.heirs_connect_page_posts(author_id);
alter table public.heirs_connect_page_posts enable row level security;
grant select,insert,update,delete on public.heirs_connect_page_posts to authenticated;
drop policy if exists "connect members read page posts" on public.heirs_connect_page_posts;
create policy "connect members read page posts" on public.heirs_connect_page_posts
for select to authenticated
using (exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled));
drop policy if exists "page admins create page posts" on public.heirs_connect_page_posts;
create policy "page admins create page posts" on public.heirs_connect_page_posts
for insert to authenticated
with check (
  author_id=(select auth.uid())
  and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled)
  and exists(select 1 from public.heirs_connect_page_admins a
    where a.page_id=page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor'))
);
revoke update on public.heirs_connect_page_posts from authenticated;
grant update(body,media_url,media_type,updated_at) on public.heirs_connect_page_posts to authenticated;
drop policy if exists "page admins update page posts" on public.heirs_connect_page_posts;
create policy "page admins update page posts" on public.heirs_connect_page_posts
for update to authenticated
using (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')))
with check (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')));
drop policy if exists "page admins delete page posts" on public.heirs_connect_page_posts;
create policy "page admins delete page posts" on public.heirs_connect_page_posts
for delete to authenticated
using (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')));

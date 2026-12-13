drop policy if exists "page admins create page posts" on public.heirs_connect_page_posts;
create policy "page admins create page posts" on public.heirs_connect_page_posts
for insert to authenticated
with check (
  author_id=(select auth.uid())
  and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled)
  and exists(select 1 from public.heirs_connect_page_admins a
    where a.page_id=heirs_connect_page_posts.page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor'))
);
drop policy if exists "page admins update page posts" on public.heirs_connect_page_posts;
create policy "page admins update page posts" on public.heirs_connect_page_posts
for update to authenticated
using (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=heirs_connect_page_posts.page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')))
with check (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=heirs_connect_page_posts.page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')));
drop policy if exists "page admins delete page posts" on public.heirs_connect_page_posts;
create policy "page admins delete page posts" on public.heirs_connect_page_posts
for delete to authenticated
using (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=heirs_connect_page_posts.page_id and a.user_id=(select auth.uid()) and a.admin_role in ('owner','admin','editor')));

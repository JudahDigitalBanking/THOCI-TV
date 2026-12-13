-- Connect policy and index tuning. This keeps the same access rules while
-- evaluating auth.uid() once per statement and avoiding overlapping policies.
do $$
declare
  r record;
  v_using text;
  v_check text;
  v_sql text;
begin
  for r in
    select * from pg_policies
    where (schemaname='public' and (tablename like 'heirs_connect_%' or tablename='thoci_connect_membership_consents'))
       or (schemaname='storage' and tablename='objects' and policyname like 'Connect members%')
  loop
    v_using := case when r.qual is null then null else replace(r.qual,'auth.uid()','(select auth.uid())') end;
    v_check := case when r.with_check is null then null else replace(r.with_check,'auth.uid()','(select auth.uid())') end;
    execute format('drop policy %I on %I.%I',r.policyname,r.schemaname,r.tablename);
    v_sql := format('create policy %I on %I.%I as %s for %s to %s',
      r.policyname,r.schemaname,r.tablename,r.permissive,r.cmd,array_to_string(r.roles,', '));
    if v_using is not null then v_sql := v_sql || format(' using (%s)',v_using); end if;
    if v_check is not null then v_sql := v_sql || format(' with check (%s)',v_check); end if;
    execute v_sql;
  end loop;
end $$;

-- Replace broad ALL policies with explicit insert/delete rules, leaving one
-- SELECT policy per social relationship table.
drop policy if exists "members manage own follows" on public.heirs_connect_follows;
create policy "members create own follows" on public.heirs_connect_follows
for insert to authenticated
with check (follower_id=(select auth.uid()) and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled));
create policy "members delete own follows" on public.heirs_connect_follows
for delete to authenticated
using (follower_id=(select auth.uid()) and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled));

drop policy if exists "members follow pages" on public.heirs_connect_page_follows;
create policy "members follow pages insert" on public.heirs_connect_page_follows
for insert to authenticated
with check (user_id=(select auth.uid()) and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled));
create policy "members follow pages delete" on public.heirs_connect_page_follows
for delete to authenticated
using (user_id=(select auth.uid()) and exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.connect_enabled));

drop policy if exists "recipients update friend requests" on public.heirs_connect_friend_requests;
drop policy if exists "requesters resend declined requests" on public.heirs_connect_friend_requests;
create policy "participants update friend request status" on public.heirs_connect_friend_requests
for update to authenticated
using (
  recipient_id=(select auth.uid())
  or (requester_id=(select auth.uid()) and status in ('declined','cancelled'))
)
with check (
  recipient_id=(select auth.uid())
  or (requester_id=(select auth.uid()) and status='pending')
);

create index if not exists heirs_connect_comments_author_idx on public.heirs_connect_comments(author_id);
create index if not exists heirs_connect_follows_followed_idx on public.heirs_connect_follows(followed_id);
create index if not exists heirs_connect_friend_requests_recipient_idx on public.heirs_connect_friend_requests(recipient_id,status,created_at desc);
create index if not exists heirs_connect_live_sessions_host_idx on public.heirs_connect_live_sessions(host_id);
create index if not exists heirs_connect_messages_recipient_idx on public.heirs_connect_messages(recipient_id,sender_id,created_at desc);
create index if not exists heirs_connect_notifications_actor_idx on public.heirs_connect_notifications(actor_id);
create index if not exists heirs_connect_page_admins_user_idx on public.heirs_connect_page_admins(user_id);
create index if not exists heirs_connect_page_follows_user_idx on public.heirs_connect_page_follows(user_id);
create index if not exists heirs_connect_pages_created_by_idx on public.heirs_connect_pages(created_by);
create index if not exists heirs_connect_posts_author_idx on public.heirs_connect_posts(author_id,created_at desc);
create index if not exists heirs_connect_reactions_user_idx on public.heirs_connect_reactions(user_id);
create index if not exists heirs_connect_stories_author_idx on public.heirs_connect_stories(author_id,expires_at desc);

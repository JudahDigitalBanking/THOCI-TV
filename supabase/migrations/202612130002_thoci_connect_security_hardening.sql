-- THOCI Connect security hardening: protect membership state, enforce friends-only posts, and limit update columns.
create or replace function public.thoci_connect_protect_membership_fields()
returns trigger
language plpgsql
set search_path=public
as $$
begin
  if current_user not in ('postgres','service_role','supabase_admin') then
    if new.connect_enabled is distinct from old.connect_enabled
      or new.membership_number is distinct from old.membership_number
      or new.membership_status is distinct from old.membership_status
      or new.membership_consent_at is distinct from old.membership_consent_at
      or new.membership_consent_version is distinct from old.membership_consent_version then
      raise exception 'THOCI membership fields are managed by the membership service';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists thoci_connect_protect_membership_fields on public.heirs_profiles;
create trigger thoci_connect_protect_membership_fields
before update on public.heirs_profiles
for each row execute function public.thoci_connect_protect_membership_fields();

-- A members-only feed can still contain friends-only posts. Enforce the visibility
-- choice at the database boundary rather than trusting the browser.
drop policy if exists "connect members read posts" on public.heirs_connect_posts;
create policy "connect members read posts" on public.heirs_connect_posts
for select to authenticated
using (
  exists(select 1 from public.heirs_profiles me where me.user_id=auth.uid() and me.connect_enabled)
  and (
    visibility='public'
    or author_id=auth.uid()
    or exists(
      select 1 from public.heirs_connect_friend_requests fr
      where fr.status='accepted'
        and ((fr.requester_id=auth.uid() and fr.recipient_id=author_id)
          or (fr.recipient_id=auth.uid() and fr.requester_id=author_id))
    )
  )
);

drop policy if exists "connect read comments" on public.heirs_connect_comments;
create policy "connect read comments" on public.heirs_connect_comments
for select to authenticated
using (
  exists(
    select 1 from public.heirs_connect_posts p
    where p.id=post_id
      and (
        p.visibility='public' or p.author_id=auth.uid()
        or exists(select 1 from public.heirs_connect_friend_requests fr
          where fr.status='accepted'
            and ((fr.requester_id=auth.uid() and fr.recipient_id=p.author_id)
              or (fr.recipient_id=auth.uid() and fr.requester_id=p.author_id)))
      )
  )
  and exists(select 1 from public.heirs_profiles me where me.user_id=auth.uid() and me.connect_enabled)
);
drop policy if exists "connect create comments" on public.heirs_connect_comments;
create policy "connect create comments" on public.heirs_connect_comments
for insert to authenticated
with check (
  author_id=auth.uid()
  and exists(select 1 from public.heirs_profiles me where me.user_id=auth.uid() and me.connect_enabled)
  and exists(
    select 1 from public.heirs_connect_posts p
    where p.id=post_id
      and (
        p.visibility='public' or p.author_id=auth.uid()
        or exists(select 1 from public.heirs_connect_friend_requests fr
          where fr.status='accepted'
            and ((fr.requester_id=auth.uid() and fr.recipient_id=p.author_id)
              or (fr.recipient_id=auth.uid() and fr.requester_id=p.author_id)))
      )
  )
);

drop policy if exists "connect read reactions" on public.heirs_connect_reactions;
create policy "connect read reactions" on public.heirs_connect_reactions
for select to authenticated
using (
  exists(select 1 from public.heirs_connect_posts p
    where p.id=post_id and (
      p.visibility='public' or p.author_id=auth.uid()
      or exists(select 1 from public.heirs_connect_friend_requests fr
        where fr.status='accepted'
          and ((fr.requester_id=auth.uid() and fr.recipient_id=p.author_id)
            or (fr.recipient_id=auth.uid() and fr.requester_id=p.author_id)))
    ))
  and exists(select 1 from public.heirs_profiles me where me.user_id=auth.uid() and me.connect_enabled)
);
drop policy if exists "members react as self" on public.heirs_connect_reactions;
create policy "members react as self" on public.heirs_connect_reactions
for insert to authenticated
with check (
  user_id=auth.uid()
  and exists(select 1 from public.heirs_profiles me where me.user_id=auth.uid() and me.connect_enabled)
  and exists(select 1 from public.heirs_connect_posts p where p.id=post_id
    and (p.visibility='public' or p.author_id=auth.uid()
      or exists(select 1 from public.heirs_connect_friend_requests fr
        where fr.status='accepted'
          and ((fr.requester_id=auth.uid() and fr.recipient_id=p.author_id)
            or (fr.recipient_id=auth.uid() and fr.requester_id=p.author_id)))))
);

-- Do not allow members to elevate a page to verified or reassign its creator.
revoke update on public.heirs_connect_pages from authenticated;
grant update(name,category,description,avatar_url,cover_url)
on public.heirs_connect_pages to authenticated;
drop policy if exists "page admins update pages" on public.heirs_connect_pages;
create policy "page admins update pages" on public.heirs_connect_pages
for update to authenticated
using (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=id and a.user_id=auth.uid() and a.admin_role in ('owner','admin','editor')))
with check (exists(select 1 from public.heirs_connect_page_admins a
  where a.page_id=id and a.user_id=auth.uid() and a.admin_role in ('owner','admin','editor')));

-- Recipients can mark messages as read, but cannot rewrite conversation content.
revoke update on public.heirs_connect_messages from authenticated;
grant update(read_at) on public.heirs_connect_messages to authenticated;
drop policy if exists "recipients mark messages read" on public.heirs_connect_messages;
create policy "recipients mark messages read" on public.heirs_connect_messages
for update to authenticated
using (recipient_id=auth.uid())
with check (recipient_id=auth.uid());

-- Recipients can accept/decline requests without changing either party's identity.
revoke update on public.heirs_connect_friend_requests from authenticated;
grant update(status,updated_at) on public.heirs_connect_friend_requests to authenticated;
drop policy if exists "recipients update friend requests" on public.heirs_connect_friend_requests;
create policy "recipients update friend requests" on public.heirs_connect_friend_requests
for update to authenticated
using (recipient_id=auth.uid())
with check (recipient_id=auth.uid());

-- Users may only update the read marker on their own notifications.
revoke update on public.heirs_connect_notifications from authenticated;
grant update(read_at) on public.heirs_connect_notifications to authenticated;
drop policy if exists "members mark own notifications read" on public.heirs_connect_notifications;
create policy "members mark own notifications read" on public.heirs_connect_notifications
for update to authenticated
using (user_id=auth.uid())
with check (user_id=auth.uid());

-- Trigger functions are not public RPC endpoints.
revoke all on function public.thoci_connect_after_auth_signup() from public, anon, authenticated;
revoke all on function public.thoci_connect_notify_activity() from public, anon, authenticated;
revoke all on function public.thoci_connect_set_page_owner() from public, anon, authenticated;
revoke all on function public.thoci_connect_protect_membership_fields() from public, anon, authenticated;

-- Public media is limited to modest file sizes and only Connect members can upload
-- into their own UID-prefixed folder. Public reads are intentional for public posts.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('thoci-connect-media','thoci-connect-media',true,26214400,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Connect members upload own media" on storage.objects;
create policy "Connect members upload own media" on storage.objects
for insert to authenticated
with check (
  bucket_id='thoci-connect-media'
  and (storage.foldername(name))[1]=auth.uid()::text
  and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled)
);
drop policy if exists "Connect members delete own media" on storage.objects;
create policy "Connect members delete own media" on storage.objects
for delete to authenticated
using (bucket_id='thoci-connect-media' and (storage.foldername(name))[1]=auth.uid()::text);

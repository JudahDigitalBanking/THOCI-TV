-- Lock generated timestamps, statuses and system-managed fields behind database defaults/triggers.
revoke insert on public.heirs_connect_posts from authenticated;
grant insert(author_id,body,media_url,media_type,visibility) on public.heirs_connect_posts to authenticated;
revoke update on public.heirs_connect_posts from authenticated;
grant update(body,media_url,media_type,visibility,updated_at) on public.heirs_connect_posts to authenticated;

revoke insert on public.heirs_connect_comments from authenticated;
grant insert(post_id,author_id,body) on public.heirs_connect_comments to authenticated;

revoke insert on public.heirs_connect_reactions from authenticated;
grant insert(post_id,user_id,reaction) on public.heirs_connect_reactions to authenticated;

revoke insert on public.heirs_connect_follows from authenticated;
grant insert(follower_id,followed_id) on public.heirs_connect_follows to authenticated;

revoke insert on public.heirs_connect_friend_requests from authenticated;
grant insert(requester_id,recipient_id) on public.heirs_connect_friend_requests to authenticated;

revoke insert on public.heirs_connect_stories from authenticated;
grant insert(author_id,media_url,media_type,caption) on public.heirs_connect_stories to authenticated;

revoke insert on public.heirs_connect_messages from authenticated;
grant insert(sender_id,recipient_id,body) on public.heirs_connect_messages to authenticated;

revoke insert on public.heirs_connect_pages from authenticated;
grant insert(name,slug,category,description,avatar_url,cover_url,created_by) on public.heirs_connect_pages to authenticated;

revoke insert on public.heirs_connect_page_follows from authenticated;
grant insert(page_id,user_id) on public.heirs_connect_page_follows to authenticated;

revoke insert on public.heirs_connect_live_sessions from authenticated;
grant insert(host_id,title,room_name,status) on public.heirs_connect_live_sessions to authenticated;
revoke update on public.heirs_connect_live_sessions from authenticated;
grant update(status,started_at,ended_at) on public.heirs_connect_live_sessions to authenticated;

revoke insert on public.heirs_connect_page_posts from authenticated;
grant insert(page_id,author_id,body,media_url,media_type) on public.heirs_connect_page_posts to authenticated;

revoke insert on public.heirs_connect_notifications from authenticated;
revoke insert on public.thoci_connect_membership_consents from authenticated;
revoke insert on public.heirs_connect_page_admins from authenticated;

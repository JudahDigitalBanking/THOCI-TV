alter table public.heirs_connect_follows
  drop constraint if exists heirs_connect_follows_no_self_follow;
alter table public.heirs_connect_follows
  add constraint heirs_connect_follows_no_self_follow check(follower_id<>followed_id);

alter table public.heirs_connect_friend_requests
  drop constraint if exists heirs_connect_friend_requests_no_self;
alter table public.heirs_connect_friend_requests
  add constraint heirs_connect_friend_requests_no_self check(requester_id<>recipient_id);

alter table public.heirs_connect_messages
  drop constraint if exists heirs_connect_messages_no_self;
alter table public.heirs_connect_messages
  add constraint heirs_connect_messages_no_self check(sender_id<>recipient_id);
alter table public.heirs_connect_messages
  drop constraint if exists heirs_connect_messages_nonempty_body;
alter table public.heirs_connect_messages
  add constraint heirs_connect_messages_nonempty_body check(length(trim(coalesce(body,'')))>0);

alter table public.heirs_connect_posts
  drop constraint if exists heirs_connect_posts_nonempty;
alter table public.heirs_connect_posts
  add constraint heirs_connect_posts_nonempty check(length(trim(coalesce(body,'')))>0 or media_url is not null);

alter table public.heirs_connect_pages
  drop constraint if exists heirs_connect_pages_nonempty_name;
alter table public.heirs_connect_pages
  add constraint heirs_connect_pages_nonempty_name check(length(trim(name))>0 and length(trim(slug))>0);

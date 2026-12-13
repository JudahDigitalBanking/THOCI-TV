alter table public.heirs_connect_posts
  drop constraint if exists heirs_connect_friends_posts_text_only;
alter table public.heirs_connect_posts
  add constraint heirs_connect_friends_posts_text_only
  check (visibility <> 'friends' or media_url is null);

-- THOCI Connect social and membership foundation (additive migration).
-- Existing THOCI TV, Radio, LiveKit, schedule, audience, and Online Church data are not dropped.
create extension if not exists pgcrypto;
alter table public.heirs_profiles add column if not exists connect_enabled boolean not null default false;
alter table public.heirs_profiles add column if not exists membership_status text not null default 'active';
alter table public.heirs_profiles add column if not exists membership_consent_at timestamptz;
alter table public.heirs_profiles add column if not exists membership_consent_version text;

create table if not exists public.thoci_connect_membership_consents(
 user_id uuid primary key references auth.users(id) on delete cascade, consent_text text not null,
 consent_version text not null default '2026-12-13', accepted_at timestamptz not null default now(),
 source text not null default 'thoci-connect');
alter table public.thoci_connect_membership_consents enable row level security;
drop policy if exists "members read own connect consent" on public.thoci_connect_membership_consents;
create policy "members read own connect consent" on public.thoci_connect_membership_consents for select to authenticated using(user_id=auth.uid());

create or replace function public.thoci_accept_connect_membership()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare u auth.users%rowtype; p public.heirs_profiles%rowtype;
begin
 select * into u from auth.users where id=auth.uid(); if u.id is null then raise exception 'Sign in required'; end if;
 insert into public.heirs_profiles(user_id,display_name,connect_enabled,membership_status,membership_consent_at,membership_consent_version)
 values(u.id,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),split_part(u.email,'@',1),'THOCI Member'),true,'active',now(),'2026-12-13')
 on conflict(user_id) do update set connect_enabled=true,membership_status='active',membership_consent_at=now(),membership_consent_version='2026-12-13';
 insert into public.thoci_connect_membership_consents(user_id,consent_text,consent_version)
 values(u.id,'I understand and agree that registering for THOCI Connect also registers me as a member of THE HEIRS OF CHRIST INTERNATIONAL.','2026-12-13')
 on conflict(user_id) do update set accepted_at=now(),consent_version=excluded.consent_version,consent_text=excluded.consent_text;
 select * into p from public.heirs_profiles where user_id=u.id;
 return jsonb_build_object('user_id',p.user_id,'membership_number',p.membership_number,'membership_status',p.membership_status,'connect_enabled',p.connect_enabled);
end $$;
revoke all on function public.thoci_accept_connect_membership() from public;
grant execute on function public.thoci_accept_connect_membership() to authenticated;

create or replace function public.thoci_connect_after_auth_signup()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if coalesce(new.raw_user_meta_data->>'thoci_membership_consent','false')='true' then
  insert into public.heirs_profiles(user_id,display_name,connect_enabled,membership_status,membership_consent_at,membership_consent_version)
  values(new.id,coalesce(nullif(new.raw_user_meta_data->>'full_name',''),split_part(new.email,'@',1),'THOCI Member'),true,'active',now(),'2026-12-13')
  on conflict(user_id) do update set connect_enabled=true,membership_status='active',membership_consent_at=now(),membership_consent_version='2026-12-13';
  insert into public.thoci_connect_membership_consents(user_id,consent_text,consent_version)
  values(new.id,'I understand and agree that registering for THOCI Connect also registers me as a member of THE HEIRS OF CHRIST INTERNATIONAL.','2026-12-13') on conflict(user_id) do nothing;
 end if; return new;
end $$;
drop trigger if exists thoci_connect_auth_signup on auth.users;
create trigger thoci_connect_auth_signup after insert on auth.users for each row execute function public.thoci_connect_after_auth_signup();

create table if not exists public.heirs_connect_posts(id uuid primary key default gen_random_uuid(),author_id uuid not null references public.heirs_profiles(user_id) on delete cascade,body text,media_url text,media_type text check(media_type in('image','video','link')),visibility text not null default 'public' check(visibility in('public','friends')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),check(nullif(trim(coalesce(body,'')),'') is not null or media_url is not null));
create index if not exists heirs_connect_posts_created_idx on public.heirs_connect_posts(created_at desc);
create table if not exists public.heirs_connect_comments(id uuid primary key default gen_random_uuid(),post_id uuid not null references public.heirs_connect_posts(id) on delete cascade,author_id uuid not null references public.heirs_profiles(user_id) on delete cascade,body text not null check(length(trim(body))>0),created_at timestamptz not null default now());
create index if not exists heirs_connect_comments_post_idx on public.heirs_connect_comments(post_id,created_at);
create table if not exists public.heirs_connect_reactions(post_id uuid not null references public.heirs_connect_posts(id) on delete cascade,user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,reaction text not null default 'like' check(reaction in('like','love','care','celebrate','pray')),created_at timestamptz not null default now(),primary key(post_id,user_id));
create table if not exists public.heirs_connect_follows(follower_id uuid not null references public.heirs_profiles(user_id) on delete cascade,followed_id uuid not null references public.heirs_profiles(user_id) on delete cascade,created_at timestamptz not null default now(),primary key(follower_id,followed_id),check(follower_id<>followed_id));
create table if not exists public.heirs_connect_friend_requests(id uuid primary key default gen_random_uuid(),requester_id uuid not null references public.heirs_profiles(user_id) on delete cascade,recipient_id uuid not null references public.heirs_profiles(user_id) on delete cascade,status text not null default 'pending' check(status in('pending','accepted','declined','cancelled')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),check(requester_id<>recipient_id),unique(requester_id,recipient_id));
create table if not exists public.heirs_connect_stories(id uuid primary key default gen_random_uuid(),author_id uuid not null references public.heirs_profiles(user_id) on delete cascade,media_url text not null,media_type text not null check(media_type in('image','video')),caption text,created_at timestamptz not null default now(),expires_at timestamptz not null default(now()+interval '24 hours'));
create index if not exists heirs_connect_stories_expiry_idx on public.heirs_connect_stories(expires_at desc);
create table if not exists public.heirs_connect_pages(id uuid primary key default gen_random_uuid(),name text not null,slug text not null unique,category text not null default 'Ministry',description text,avatar_url text,cover_url text,created_by uuid not null references public.heirs_profiles(user_id),is_verified boolean not null default false,created_at timestamptz not null default now());
create table if not exists public.heirs_connect_page_admins(page_id uuid not null references public.heirs_connect_pages(id) on delete cascade,user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,admin_role text not null default 'admin' check(admin_role in('owner','admin','editor')),created_at timestamptz not null default now(),primary key(page_id,user_id));
create table if not exists public.heirs_connect_page_follows(page_id uuid not null references public.heirs_connect_pages(id) on delete cascade,user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,created_at timestamptz not null default now(),primary key(page_id,user_id));
create table if not exists public.heirs_connect_messages(id uuid primary key default gen_random_uuid(),sender_id uuid not null references public.heirs_profiles(user_id) on delete cascade,recipient_id uuid not null references public.heirs_profiles(user_id) on delete cascade,body text,media_url text,created_at timestamptz not null default now(),read_at timestamptz,check(sender_id<>recipient_id),check(nullif(trim(coalesce(body,'')),'') is not null or media_url is not null));
create index if not exists heirs_connect_messages_pair_idx on public.heirs_connect_messages(sender_id,recipient_id,created_at desc);
create table if not exists public.heirs_connect_live_sessions(id uuid primary key default gen_random_uuid(),host_id uuid not null references public.heirs_profiles(user_id) on delete cascade,title text not null,room_name text not null unique,status text not null default 'scheduled' check(status in('scheduled','live','ended')),started_at timestamptz,ended_at timestamptz,created_at timestamptz not null default now());
create table if not exists public.heirs_connect_notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,actor_id uuid references public.heirs_profiles(user_id) on delete set null,notification_type text not null,entity_id uuid,message text not null,read_at timestamptz,created_at timestamptz not null default now());
create index if not exists heirs_connect_notifications_user_idx on public.heirs_connect_notifications(user_id,created_at desc);

alter table public.heirs_connect_posts enable row level security;
alter table public.heirs_connect_comments enable row level security;
alter table public.heirs_connect_reactions enable row level security;
alter table public.heirs_connect_follows enable row level security;
alter table public.heirs_connect_friend_requests enable row level security;
alter table public.heirs_connect_stories enable row level security;
alter table public.heirs_connect_pages enable row level security;
alter table public.heirs_connect_page_admins enable row level security;
alter table public.heirs_connect_page_follows enable row level security;
alter table public.heirs_connect_messages enable row level security;
alter table public.heirs_connect_live_sessions enable row level security;
alter table public.heirs_connect_notifications enable row level security;

drop policy if exists "connect members read posts" on public.heirs_connect_posts;
create policy "connect members read posts" on public.heirs_connect_posts for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "connect members create own posts" on public.heirs_connect_posts;
create policy "connect members create own posts" on public.heirs_connect_posts for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "authors update own posts" on public.heirs_connect_posts;
create policy "authors update own posts" on public.heirs_connect_posts for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
drop policy if exists "authors delete own posts" on public.heirs_connect_posts;
create policy "authors delete own posts" on public.heirs_connect_posts for delete to authenticated using(author_id=auth.uid());
drop policy if exists "connect read comments" on public.heirs_connect_comments;
create policy "connect read comments" on public.heirs_connect_comments for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "connect create comments" on public.heirs_connect_comments;
create policy "connect create comments" on public.heirs_connect_comments for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "authors delete own comments" on public.heirs_connect_comments;
create policy "authors delete own comments" on public.heirs_connect_comments for delete to authenticated using(author_id=auth.uid());
drop policy if exists "connect read reactions" on public.heirs_connect_reactions;
create policy "connect read reactions" on public.heirs_connect_reactions for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members react as self" on public.heirs_connect_reactions;
create policy "members react as self" on public.heirs_connect_reactions for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members remove own reactions" on public.heirs_connect_reactions;
create policy "members remove own reactions" on public.heirs_connect_reactions for delete to authenticated using(user_id=auth.uid());
drop policy if exists "members read follows" on public.heirs_connect_follows;
create policy "members read follows" on public.heirs_connect_follows for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members manage own follows" on public.heirs_connect_follows;
create policy "members manage own follows" on public.heirs_connect_follows for all to authenticated using(follower_id=auth.uid()) with check(follower_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members read friend requests" on public.heirs_connect_friend_requests;
create policy "members read friend requests" on public.heirs_connect_friend_requests for select to authenticated using(requester_id=auth.uid() or recipient_id=auth.uid());
drop policy if exists "members send friend requests" on public.heirs_connect_friend_requests;
create policy "members send friend requests" on public.heirs_connect_friend_requests for insert to authenticated with check(requester_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "recipients update friend requests" on public.heirs_connect_friend_requests;
create policy "recipients update friend requests" on public.heirs_connect_friend_requests for update to authenticated using(recipient_id=auth.uid()) with check(recipient_id=auth.uid());
drop policy if exists "members read active stories" on public.heirs_connect_stories;
create policy "members read active stories" on public.heirs_connect_stories for select to authenticated using(expires_at>now() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members create own stories" on public.heirs_connect_stories;
create policy "members create own stories" on public.heirs_connect_stories for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "authors delete own stories" on public.heirs_connect_stories;
create policy "authors delete own stories" on public.heirs_connect_stories for delete to authenticated using(author_id=auth.uid());
drop policy if exists "members read pages" on public.heirs_connect_pages;
create policy "members read pages" on public.heirs_connect_pages for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members create pages" on public.heirs_connect_pages;
create policy "members create pages" on public.heirs_connect_pages for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "page admins update pages" on public.heirs_connect_pages;
create policy "page admins update pages" on public.heirs_connect_pages for update to authenticated using(exists(select 1 from public.heirs_connect_page_admins a where a.page_id=id and a.user_id=auth.uid()));
drop policy if exists "members read page admins" on public.heirs_connect_page_admins;
create policy "members read page admins" on public.heirs_connect_page_admins for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "page owners add admins" on public.heirs_connect_page_admins;
create policy "page owners add admins" on public.heirs_connect_page_admins for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.heirs_connect_pages p where p.id=page_id and p.created_by=auth.uid()));
drop policy if exists "members read page follows" on public.heirs_connect_page_follows;
create policy "members read page follows" on public.heirs_connect_page_follows for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members follow pages" on public.heirs_connect_page_follows;
create policy "members follow pages" on public.heirs_connect_page_follows for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "participants read own messages" on public.heirs_connect_messages;
create policy "participants read own messages" on public.heirs_connect_messages for select to authenticated using((sender_id=auth.uid() or recipient_id=auth.uid()) and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members send messages" on public.heirs_connect_messages;
create policy "members send messages" on public.heirs_connect_messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled) and exists(select 1 from public.heirs_profiles p where p.user_id=recipient_id and p.connect_enabled));
drop policy if exists "recipients mark messages read" on public.heirs_connect_messages;
create policy "recipients mark messages read" on public.heirs_connect_messages for update to authenticated using(recipient_id=auth.uid()) with check(recipient_id=auth.uid());
drop policy if exists "members read live sessions" on public.heirs_connect_live_sessions;
create policy "members read live sessions" on public.heirs_connect_live_sessions for select to authenticated using(exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "members create own live sessions" on public.heirs_connect_live_sessions;
create policy "members create own live sessions" on public.heirs_connect_live_sessions for insert to authenticated with check(host_id=auth.uid() and exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.connect_enabled));
drop policy if exists "hosts update own live sessions" on public.heirs_connect_live_sessions;
create policy "hosts update own live sessions" on public.heirs_connect_live_sessions for update to authenticated using(host_id=auth.uid()) with check(host_id=auth.uid());
drop policy if exists "members read own notifications" on public.heirs_connect_notifications;
create policy "members read own notifications" on public.heirs_connect_notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists "members mark own notifications read" on public.heirs_connect_notifications;
create policy "members mark own notifications read" on public.heirs_connect_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

create or replace function public.thoci_connect_set_page_owner() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.heirs_connect_page_admins(page_id,user_id,admin_role) values(new.id,new.created_by,'owner') on conflict do nothing; return new; end $$;
drop trigger if exists thoci_connect_page_owner on public.heirs_connect_pages;
create trigger thoci_connect_page_owner after insert on public.heirs_connect_pages for each row execute function public.thoci_connect_set_page_owner();
grant select,insert,update,delete on public.heirs_connect_posts,public.heirs_connect_comments,public.heirs_connect_reactions,public.heirs_connect_follows,public.heirs_connect_friend_requests,public.heirs_connect_stories,public.heirs_connect_pages,public.heirs_connect_page_admins,public.heirs_connect_page_follows,public.heirs_connect_messages,public.heirs_connect_live_sessions,public.heirs_connect_notifications to authenticated;


alter table public.heirs_profiles alter column membership_number set default ('THOCI-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
create or replace function public.thoci_connect_notify_activity()
returns trigger language plpgsql security definer set search_path=public as $$
declare target uuid; actor uuid; kind text; message_text text; entity uuid;
begin
 if tg_table_name='heirs_connect_comments' then select author_id into target from public.heirs_connect_posts where id=new.post_id; actor:=new.author_id; kind:='comment'; message_text:='commented on your post'; entity:=new.post_id;
 elsif tg_table_name='heirs_connect_reactions' then select author_id into target from public.heirs_connect_posts where id=new.post_id; actor:=new.user_id; kind:='reaction'; message_text:='reacted to your post'; entity:=new.post_id;
 elsif tg_table_name='heirs_connect_friend_requests' then target:=new.recipient_id; actor:=new.requester_id; kind:='friend_request'; message_text:='sent you a friend request'; entity:=new.id;
 elsif tg_table_name='heirs_connect_follows' then target:=new.followed_id; actor:=new.follower_id; kind:='follow'; message_text:='started following you'; entity:=new.follower_id;
 elsif tg_table_name='heirs_connect_messages' then target:=new.recipient_id; actor:=new.sender_id; kind:='message'; message_text:='sent you a message'; entity:=new.id; end if;
 if target is not null and actor is distinct from target then insert into public.heirs_connect_notifications(user_id,actor_id,notification_type,entity_id,message) values(target,actor,kind,entity,message_text); end if;
 return new;
end $$;
drop trigger if exists heirs_connect_comment_notice on public.heirs_connect_comments;
create trigger heirs_connect_comment_notice after insert on public.heirs_connect_comments for each row execute function public.thoci_connect_notify_activity();
drop trigger if exists heirs_connect_reaction_notice on public.heirs_connect_reactions;
create trigger heirs_connect_reaction_notice after insert on public.heirs_connect_reactions for each row execute function public.thoci_connect_notify_activity();
drop trigger if exists heirs_connect_friend_notice on public.heirs_connect_friend_requests;
create trigger heirs_connect_friend_notice after insert on public.heirs_connect_friend_requests for each row execute function public.thoci_connect_notify_activity();
drop trigger if exists heirs_connect_follow_notice on public.heirs_connect_follows;
create trigger heirs_connect_follow_notice after insert on public.heirs_connect_follows for each row execute function public.thoci_connect_notify_activity();
drop trigger if exists heirs_connect_message_notice on public.heirs_connect_messages;
create trigger heirs_connect_message_notice after insert on public.heirs_connect_messages for each row execute function public.thoci_connect_notify_activity();

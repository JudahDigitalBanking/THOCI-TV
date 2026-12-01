create extension if not exists pgcrypto;
create table if not exists public.heirs_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Heirs Member', avatar_url text, country text, city text, department text,
 membership_number text unique default ('HEIR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
 role text not null default 'member' check(role in ('member','moderator','pastor','branch_coordinator','admin','general_overseer')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.heirs_branches (
 id uuid primary key default gen_random_uuid(), name text not null, city text, country text not null,
 coordinator_id uuid references public.heirs_profiles(user_id) on delete set null, description text,
 is_active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.heirs_groups (
 id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique, description text,
 group_type text not null default 'department' check(group_type in ('general','department','branch','prayer','announcement','ministry')),
 visibility text not null default 'public' check(visibility in ('public','private','invite_only')),
 branch_id uuid references public.heirs_branches(id) on delete set null,
 created_by uuid references public.heirs_profiles(user_id) on delete set null,
 is_announcement_only boolean not null default false, is_active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.heirs_group_members (
 group_id uuid not null references public.heirs_groups(id) on delete cascade,
 user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
 member_role text not null default 'member' check(member_role in ('member','moderator','admin')),
 joined_at timestamptz not null default now(), muted_until timestamptz, primary key(group_id,user_id)
);
create table if not exists public.heirs_messages (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.heirs_groups(id) on delete cascade,
 sender_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
 message_type text not null default 'text' check(message_type in ('text','image','video','audio','file','system')),
 body text, attachment_url text, attachment_name text, reply_to uuid references public.heirs_messages(id) on delete set null,
 edited_at timestamptz, deleted_at timestamptz, created_at timestamptz not null default now(),
 constraint heirs_message_content check(body is not null or attachment_url is not null)
);
create table if not exists public.heirs_message_reactions (
 message_id uuid not null references public.heirs_messages(id) on delete cascade,
 user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
 emoji text not null check(char_length(emoji) between 1 and 16), created_at timestamptz not null default now(),
 primary key(message_id,user_id,emoji)
);
create index if not exists heirs_messages_group_created_idx on public.heirs_messages(group_id,created_at desc);
create index if not exists heirs_group_members_user_idx on public.heirs_group_members(user_id,joined_at desc);
create index if not exists heirs_groups_active_idx on public.heirs_groups(is_active,group_type);
create or replace function public.heirs_is_member(target_group uuid) returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.heirs_group_members gm where gm.group_id=target_group and gm.user_id=auth.uid()) $$;
create or replace function public.heirs_is_group_admin(target_group uuid) returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.heirs_group_members gm where gm.group_id=target_group and gm.user_id=auth.uid() and gm.member_role in ('admin','moderator')) $$;
create or replace function public.heirs_is_platform_admin() returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.role in ('admin','general_overseer','pastor')) $$;
create or replace function public.heirs_handle_new_user() returns trigger language plpgsql security definer set search_path=public
as $$ declare new_user_name text; begin
 new_user_name:=coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(split_part(coalesce(new.email,''),'@',1),''),'Heirs Member');
 insert into public.heirs_profiles(user_id,display_name) values(new.id,new_user_name) on conflict(user_id) do nothing;
 insert into public.heirs_group_members(group_id,user_id,member_role)
 select g.id,new.id,'member' from public.heirs_groups g where g.slug='heirs-general-assembly' on conflict(group_id,user_id) do nothing;
 return new; end $$;
drop trigger if exists heirs_auth_user_created on auth.users;
create trigger heirs_auth_user_created after insert on auth.users for each row execute procedure public.heirs_handle_new_user();
alter table public.heirs_profiles enable row level security;
alter table public.heirs_branches enable row level security;
alter table public.heirs_groups enable row level security;
alter table public.heirs_group_members enable row level security;
alter table public.heirs_messages enable row level security;
alter table public.heirs_message_reactions enable row level security;
drop policy if exists "profiles visible to signed in members" on public.heirs_profiles;
create policy "profiles visible to signed in members" on public.heirs_profiles for select to authenticated using(true);
drop policy if exists "members update own profile" on public.heirs_profiles;
create policy "members update own profile" on public.heirs_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "branches visible to members" on public.heirs_branches;
create policy "branches visible to members" on public.heirs_branches for select to authenticated using(is_active);
drop policy if exists "admins manage branches" on public.heirs_branches;
create policy "admins manage branches" on public.heirs_branches for all to authenticated using(public.heirs_is_platform_admin()) with check(public.heirs_is_platform_admin());
drop policy if exists "active groups visible to members" on public.heirs_groups;
create policy "active groups visible to members" on public.heirs_groups for select to authenticated using(is_active and (visibility='public' or public.heirs_is_member(id)));
drop policy if exists "platform admins manage groups" on public.heirs_groups;
create policy "platform admins manage groups" on public.heirs_groups for all to authenticated using(public.heirs_is_platform_admin()) with check(public.heirs_is_platform_admin());
drop policy if exists "members view group membership" on public.heirs_group_members;
create policy "members view group membership" on public.heirs_group_members for select to authenticated using(public.heirs_is_member(group_id) or user_id=auth.uid());
drop policy if exists "members join public groups" on public.heirs_group_members;
create policy "members join public groups" on public.heirs_group_members for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.heirs_groups g where g.id=group_id and g.is_active and g.visibility='public'));
drop policy if exists "group admins manage memberships" on public.heirs_group_members;
create policy "group admins manage memberships" on public.heirs_group_members for all to authenticated using(public.heirs_is_group_admin(group_id) or public.heirs_is_platform_admin()) with check(public.heirs_is_group_admin(group_id) or public.heirs_is_platform_admin());
drop policy if exists "members read group messages" on public.heirs_messages;
create policy "members read group messages" on public.heirs_messages for select to authenticated using(public.heirs_is_member(group_id));
drop policy if exists "members send group messages" on public.heirs_messages;
create policy "members send group messages" on public.heirs_messages for insert to authenticated with check(sender_id=auth.uid() and public.heirs_is_member(group_id) and (not exists(select 1 from public.heirs_groups g where g.id=group_id and g.is_announcement_only) or public.heirs_is_group_admin(group_id) or public.heirs_is_platform_admin()));
drop policy if exists "senders edit own messages" on public.heirs_messages;
create policy "senders edit own messages" on public.heirs_messages for update to authenticated using(sender_id=auth.uid() or public.heirs_is_group_admin(group_id)) with check(sender_id=auth.uid() or public.heirs_is_group_admin(group_id));
drop policy if exists "senders delete own messages" on public.heirs_messages;
create policy "senders delete own messages" on public.heirs_messages for delete to authenticated using(sender_id=auth.uid() or public.heirs_is_group_admin(group_id));
drop policy if exists "members read reactions" on public.heirs_message_reactions;
create policy "members read reactions" on public.heirs_message_reactions for select to authenticated using(exists(select 1 from public.heirs_messages m where m.id=message_id and public.heirs_is_member(m.group_id)));
drop policy if exists "members manage own reactions" on public.heirs_message_reactions;
create policy "members manage own reactions" on public.heirs_message_reactions for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.heirs_messages m where m.id=message_id and public.heirs_is_member(m.group_id)));
insert into public.heirs_groups(name,slug,description,group_type,visibility,is_announcement_only) values
('Heirs General Assembly','heirs-general-assembly','The main fellowship for the global Heirs Online Church.','general','public',false),
('Heir General — Official Announcements','heir-general-announcements','Official ministry announcements from the General Overseer and authorized leaders.','announcement','public',true),
('Prayer & Intercession','prayer-and-intercession','Prayer requests, intercession and scheduled prayer gatherings.','prayer','public',false),
('Youth & Young Adults','youth-young-adults','Fellowship for young people across the Heirs family.','department','public',false),
('Women of the Heirs','women-of-the-heirs','Women’s fellowship, encouragement and ministry updates.','department','public',false),
('Men of the Heirs','men-of-the-heirs','Men’s fellowship, discipleship and service.','department','public',false),
('Choir & Worship','choir-and-worship','Worship team fellowship and music ministry.','department','public',false),
('Ministers & Workers','ministers-and-workers','Coordination for approved ministers and ministry workers.','ministry','private',false),
('Bible Study','bible-study','Scripture study, questions and discipleship.','ministry','public',false),
('Testimonies & Thanksgiving','testimonies-and-thanksgiving','Share testimonies for encouragement and moderation.','ministry','public',false)
on conflict(slug) do nothing;
insert into public.heirs_branches(name,city,country,description)
select 'HEIR ILE-IFE','Ile-Ife','Nigeria','The founding local fellowship of Heirs Online Church'
where not exists(select 1 from public.heirs_branches where name='HEIR ILE-IFE');
alter publication supabase_realtime add table public.heirs_messages;
alter publication supabase_realtime add table public.heirs_message_reactions;

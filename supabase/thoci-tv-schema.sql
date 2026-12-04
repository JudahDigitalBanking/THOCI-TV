-- THOCI TV shared database schema and row-level security
create extension if not exists pgcrypto;
create table if not exists public.thoci_admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.thoci_admins(email,enabled)
values ('apostlesministries21@gmail.com',true)
on conflict (email) do update set enabled=true;

create or replace function public.is_thoci_admin()
returns boolean language sql stable security definer
set search_path=public
as $$
  select exists (
    select 1 from public.thoci_admins a
    where lower(a.email)=lower(coalesce(auth.jwt()->>'email',''))
      and a.enabled=true
  );
$$;
revoke all on function public.is_thoci_admin() from public;
grant execute on function public.is_thoci_admin() to anon, authenticated;

create table if not exists public.thoci_videos (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 speaker text,
 media_url text not null,
 published boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.thoci_audios (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 media_url text not null,
 published boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.thoci_events (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 event_date text,
 description text,
 published boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.thoci_settings (
 key text primary key,
 value jsonb not null,
 updated_at timestamptz not null default now()
);
create table if not exists public.thoci_submissions (
 id uuid primary key default gen_random_uuid(),
 submission_type text not null check (submission_type in ('Prayer / counselling','Testimony','Membership interest')),
 name text not null,
 contact text,
 email text,
 country text,
 category text,
 message text,
 created_at timestamptz not null default now()
);

alter table public.thoci_admins enable row level security;
alter table public.thoci_videos enable row level security;
alter table public.thoci_audios enable row level security;
alter table public.thoci_events enable row level security;
alter table public.thoci_settings enable row level security;
alter table public.thoci_submissions enable row level security;

drop policy if exists "public read published videos" on public.thoci_videos;
create policy "public read published videos" on public.thoci_videos for select to anon,authenticated using (published or public.is_thoci_admin());
drop policy if exists "admin manage videos" on public.thoci_videos;
create policy "admin manage videos" on public.thoci_videos for all to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
drop policy if exists "public read published audios" on public.thoci_audios;
create policy "public read published audios" on public.thoci_audios for select to anon,authenticated using (published or public.is_thoci_admin());
drop policy if exists "admin manage audios" on public.thoci_audios;
create policy "admin manage audios" on public.thoci_audios for all to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
drop policy if exists "public read published events" on public.thoci_events;
create policy "public read published events" on public.thoci_events for select to anon,authenticated using (published or public.is_thoci_admin());
drop policy if exists "admin manage events" on public.thoci_events;
create policy "admin manage events" on public.thoci_events for all to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
drop policy if exists "public read live stream setting" on public.thoci_settings;
create policy "public read live stream setting" on public.thoci_settings for select to anon,authenticated using (key in ('live_stream','announcements') or public.is_thoci_admin());
drop policy if exists "admin manage settings" on public.thoci_settings;
create policy "admin manage settings" on public.thoci_settings for all to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
drop policy if exists "public submit ministry forms" on public.thoci_submissions;
create policy "public submit ministry forms" on public.thoci_submissions for insert to anon,authenticated with check (true);
drop policy if exists "admin read submissions" on public.thoci_submissions;
create policy "admin read submissions" on public.thoci_submissions for select to authenticated using (public.is_thoci_admin());
drop policy if exists "admin update submissions" on public.thoci_submissions;
create policy "admin update submissions" on public.thoci_submissions for update to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
drop policy if exists "admin delete submissions" on public.thoci_submissions;
create policy "admin delete submissions" on public.thoci_submissions for delete to authenticated using (public.is_thoci_admin());

-- Explicit API privileges (RLS still controls which rows are visible or writable).
grant usage on schema public to anon, authenticated;
grant select on public.thoci_videos, public.thoci_audios, public.thoci_events, public.thoci_settings to anon, authenticated;
grant insert on public.thoci_submissions to anon, authenticated;
grant select, insert, update, delete on public.thoci_videos, public.thoci_audios, public.thoci_events, public.thoci_settings to authenticated;
grant select, update, delete on public.thoci_submissions to authenticated;

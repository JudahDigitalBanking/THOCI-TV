-- THOCI-TV newsletter, homepage carousel, and image upload support.
create table if not exists public.thoci_newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  status text not null default 'active' check (status in ('active','unsubscribed')),
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  constraint thoci_newsletter_subscribers_email_unique unique (email),
  constraint thoci_newsletter_subscribers_name_nonempty check (length(trim(full_name)) > 0),
  constraint thoci_newsletter_subscribers_email_nonempty check (length(trim(email)) > 3)
);
create table if not exists public.thoci_newsletters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique,
  summary text,
  body text,
  cover_image_url text,
  attachment_url text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.thoci_homepage_slides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text,
  button_text text,
  button_url text,
  sort_order integer not null default 0,
  duration_seconds integer not null default 6 check (duration_seconds between 3 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.thoci_newsletter_subscribers enable row level security;
alter table public.thoci_newsletters enable row level security;
alter table public.thoci_homepage_slides enable row level security;
grant select, insert, update, delete on public.thoci_newsletter_subscribers to anon, authenticated;
grant select, insert, update, delete on public.thoci_newsletters to anon, authenticated;
grant select, insert, update, delete on public.thoci_homepage_slides to anon, authenticated;
drop policy if exists "Anyone can subscribe to THOCI newsletter" on public.thoci_newsletter_subscribers;
create policy "Anyone can subscribe to THOCI newsletter" on public.thoci_newsletter_subscribers for insert to anon, authenticated
with check (length(trim(full_name)) > 0 and length(trim(email)) > 3 and status = 'active');
drop policy if exists "Founder can manage THOCI newsletter subscribers" on public.thoci_newsletter_subscribers;
create policy "Founder can manage THOCI newsletter subscribers" on public.thoci_newsletter_subscribers for all to authenticated
using ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com')
with check ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com');
drop policy if exists "Public can read published THOCI newsletters" on public.thoci_newsletters;
create policy "Public can read published THOCI newsletters" on public.thoci_newsletters for select to anon, authenticated
using (status = 'published' and published_at is not null);
drop policy if exists "Founder can manage THOCI newsletters" on public.thoci_newsletters;
create policy "Founder can manage THOCI newsletters" on public.thoci_newsletters for all to authenticated
using ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com')
with check ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com');
drop policy if exists "Public can read active THOCI homepage slides" on public.thoci_homepage_slides;
create policy "Public can read active THOCI homepage slides" on public.thoci_homepage_slides for select to anon, authenticated
using (is_active = true);
drop policy if exists "Founder can manage THOCI homepage slides" on public.thoci_homepage_slides;
create policy "Founder can manage THOCI homepage slides" on public.thoci_homepage_slides for all to authenticated
using ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com')
with check ((select auth.jwt()->>'email') = 'apostlesministries21@gmail.com');
create index if not exists thoci_newsletter_subscribers_status_idx on public.thoci_newsletter_subscribers(status);
create index if not exists thoci_newsletters_published_idx on public.thoci_newsletters(status, published_at desc);
create index if not exists thoci_homepage_slides_active_order_idx on public.thoci_homepage_slides(is_active, sort_order);

-- Authenticated THOCI administrators can upload and manage images in the existing public media bucket.
drop policy if exists "THOCI admins upload newsletter and slide images" on storage.objects;
create policy "THOCI admins upload newsletter and slide images" on storage.objects
for insert to authenticated with check (bucket_id = 'thoci-media' and public.is_thoci_admin());
drop policy if exists "THOCI admins update newsletter and slide images" on storage.objects;
create policy "THOCI admins update newsletter and slide images" on storage.objects
for update to authenticated using (bucket_id = 'thoci-media' and public.is_thoci_admin())
with check (bucket_id = 'thoci-media' and public.is_thoci_admin());
drop policy if exists "THOCI admins delete newsletter and slide images" on storage.objects;
create policy "THOCI admins delete newsletter and slide images" on storage.objects
for delete to authenticated using (bucket_id = 'thoci-media' and public.is_thoci_admin());

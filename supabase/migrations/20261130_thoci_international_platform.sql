-- THOCI-TV international platform expansion (additive and reversible)
-- Safe to apply alongside existing THOCI tables. No existing tables or records are altered.
create table if not exists public.thoci_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('ministry_history','leadership','prophetic_teaching','crusade','humanitarian','blog','bookstore','broadcast')),
  title text not null,
  slug text,
  summary text,
  body text,
  image_url text,
  media_url text,
  country text,
  location text,
  event_date timestamptz,
  language text not null default 'English',
  price_ngn numeric(12,2),
  external_payment_url text,
  approved boolean not null default true,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists thoci_content_type_slug_uq
  on public.thoci_content(content_type, slug) where slug is not null;
create index if not exists thoci_content_public_idx
  on public.thoci_content(content_type, published, approved, created_at desc);
alter table public.thoci_content enable row level security;
drop policy if exists "Public read approved published THOCI content" on public.thoci_content;
create policy "Public read approved published THOCI content"
  on public.thoci_content for select to anon, authenticated
  using ((published = true and approved = true) or public.is_thoci_admin());
drop policy if exists "THOCI admins manage platform content" on public.thoci_content;
create policy "THOCI admins manage platform content"
  on public.thoci_content for all to authenticated
  using (public.is_thoci_admin()) with check (public.is_thoci_admin());
grant select on public.thoci_content to anon, authenticated;
grant insert, update, delete on public.thoci_content to authenticated;

create table if not exists public.thoci_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  contact text,
  country text not null,
  partner_type text not null,
  message text,
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now()
);
alter table public.thoci_partners enable row level security;
drop policy if exists "Public submit THOCI partnership applications" on public.thoci_partners;
create policy "Public submit THOCI partnership applications"
  on public.thoci_partners for insert to anon, authenticated
  with check (status = 'pending');
drop policy if exists "THOCI admins manage partnership applications" on public.thoci_partners;
create policy "THOCI admins manage partnership applications"
  on public.thoci_partners for all to authenticated
  using (public.is_thoci_admin()) with check (public.is_thoci_admin());
grant insert on public.thoci_partners to anon, authenticated;
grant select, update, delete on public.thoci_partners to authenticated;

create table if not exists public.thoci_book_orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_contact text,
  item_title text not null,
  amount_ngn numeric(12,2) not null check (amount_ngn > 0),
  payment_reference text,
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed')),
  created_at timestamptz not null default now()
);
alter table public.thoci_book_orders enable row level security;
drop policy if exists "THOCI admins manage bookstore orders" on public.thoci_book_orders;
create policy "THOCI admins manage bookstore orders"
  on public.thoci_book_orders for all to authenticated
  using (public.is_thoci_admin()) with check (public.is_thoci_admin());
grant select, insert, update, delete on public.thoci_book_orders to authenticated;

comment on table public.thoci_content is 'Approved editorial content for THOCI-TV international platform modules.';
comment on table public.thoci_partners is 'International prayer, media, mission, humanitarian and financial partnership applications.';
comment on table public.thoci_book_orders is 'Administrative purchase records for the THOCI Christian bookstore.';

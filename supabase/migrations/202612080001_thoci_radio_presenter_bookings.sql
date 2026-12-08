create extension if not exists btree_gist;

create table if not exists public.thoci_radio_presenter_bookings (
  id uuid primary key default gen_random_uuid(),
  access_token_hash text not null,
  presenter_name text not null check (length(btrim(presenter_name)) between 2 and 120),
  presenter_email text not null check (length(btrim(presenter_email)) <= 254),
  presenter_phone text not null check (length(btrim(presenter_phone)) between 7 and 40),
  programme_title text not null check (length(btrim(programme_title)) between 2 and 160),
  programme_description text not null default '' check (length(programme_description) <= 2000),
  duration_minutes integer not null check (duration_minutes in (30,60,120)),
  amount_ngn integer not null check (
    (duration_minutes=30 and amount_ngn=2000) or
    (duration_minutes=60 and amount_ngn=5000) or
    (duration_minutes=120 and amount_ngn=10000)
  ),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending_payment' check (status in ('pending_payment','scheduled','live','completed','cancelled','payment_failed')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  payment_reference text unique,
  recording_url text,
  recording_status text not null default 'not_started' check (recording_status in ('not_started','recording','processing','ready','failed')),
  livekit_room text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint thoci_radio_presenter_booking_time_valid check (ends_at > starts_at),
  constraint thoci_radio_presenter_booking_no_overlap
    exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&)
    where (status in ('pending_payment','scheduled','live'))
);

create index if not exists thoci_radio_presenter_bookings_email_idx
  on public.thoci_radio_presenter_bookings (lower(presenter_email), created_at desc);
create index if not exists thoci_radio_presenter_bookings_start_idx
  on public.thoci_radio_presenter_bookings (starts_at, status);

alter table public.thoci_radio_presenter_bookings enable row level security;
revoke all on public.thoci_radio_presenter_bookings from anon, authenticated;
grant all on public.thoci_radio_presenter_bookings to service_role;

comment on table public.thoci_radio_presenter_bookings is
'Paid THOCI Radio presenter bookings. All public operations are mediated by the THOCI Office API; presenter access uses a one-time secret token whose hash is stored here.';

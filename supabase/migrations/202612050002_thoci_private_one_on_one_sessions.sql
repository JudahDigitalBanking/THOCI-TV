create table if not exists public.thoci_private_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  member_name text not null,
  member_email text not null,
  member_contact text not null,
  request_message text,
  amount_ngn integer not null check (amount_ngn > 0),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed')),
  payment_reference text unique,
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment','pending_review','approved','declined','completed','cancelled')),
  appointment_at timestamptz,
  room_name text not null unique,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists thoci_private_sessions_user_created_idx on public.thoci_private_sessions(user_id, created_at desc);
create index if not exists thoci_private_sessions_status_idx on public.thoci_private_sessions(status, appointment_at);
alter table public.thoci_private_sessions enable row level security;
drop policy if exists "members read own private sessions" on public.thoci_private_sessions;
create policy "members read own private sessions" on public.thoci_private_sessions for select to authenticated using (auth.uid() = user_id or public.is_thoci_admin());
drop policy if exists "members create own private sessions" on public.thoci_private_sessions;
create policy "members create own private sessions" on public.thoci_private_sessions for insert to authenticated with check (auth.uid() = user_id and payment_status = 'pending' and status = 'awaiting_payment');
drop policy if exists "admins manage private sessions" on public.thoci_private_sessions;
create policy "admins manage private sessions" on public.thoci_private_sessions for update to authenticated using (public.is_thoci_admin()) with check (public.is_thoci_admin());
grant select, insert, update on public.thoci_private_sessions to authenticated;

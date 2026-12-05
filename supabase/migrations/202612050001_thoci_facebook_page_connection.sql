-- THOCI TV Facebook Page OAuth connection.
-- Access tokens are encrypted by the Edge Function; no client-facing RLS policies are created.
create table if not exists public.thoci_facebook_page_connection (
  page_id text primary key,
  page_name text not null,
  connected_by uuid not null,
  token_ciphertext text not null,
  token_iv text not null,
  connected_at timestamptz not null default now()
);
alter table public.thoci_facebook_page_connection enable row level security;
revoke all on public.thoci_facebook_page_connection from anon, authenticated;
grant all on public.thoci_facebook_page_connection to service_role;

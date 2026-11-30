-- THOCI TV membership applications and approval workflow
-- Run once in Supabase Dashboard > SQL Editor for project jqvwvayrjmwphgpdnrbm.
create sequence if not exists public.thoci_membership_number_seq;

create table if not exists public.thoci_members (
  id uuid primary key default gen_random_uuid(),
  membership_number text unique,
  name text not null,
  email text not null,
  contact text not null,
  country text not null,
  connection text not null,
  message text,
  status text not null default 'pending' check (status in ('pending','active','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.thoci_assign_membership_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'active' and (new.membership_number is null or new.membership_number = '') then
    new.membership_number := 'THOCI-' || lpad(nextval('public.thoci_membership_number_seq')::text, 6, '0');
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists thoci_membership_number_trigger on public.thoci_members;
create trigger thoci_membership_number_trigger
before insert or update of status on public.thoci_members
for each row execute function public.thoci_assign_membership_number();

alter table public.thoci_members enable row level security;

drop policy if exists "Public can submit membership applications" on public.thoci_members;
create policy "Public can submit membership applications"
on public.thoci_members for insert to anon, authenticated
with check (status = 'pending' and membership_number is null);

drop policy if exists "THOCI admins can read membership applications" on public.thoci_members;
create policy "THOCI admins can read membership applications"
on public.thoci_members for select to authenticated
using (public.is_thoci_admin());

drop policy if exists "THOCI admins can update membership applications" on public.thoci_members;
create policy "THOCI admins can update membership applications"
on public.thoci_members for update to authenticated
using (public.is_thoci_admin())
with check (public.is_thoci_admin());

drop policy if exists "THOCI admins can delete membership applications" on public.thoci_members;
create policy "THOCI admins can delete membership applications"
on public.thoci_members for delete to authenticated
using (public.is_thoci_admin());

grant insert on public.thoci_members to anon, authenticated;
grant select, update, delete on public.thoci_members to authenticated;
grant usage, select on sequence public.thoci_membership_number_seq to authenticated;

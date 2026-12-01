-- THOCI leadership appointments and delegated group-creation permissions
create table if not exists public.heirs_leadership_appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
  office_title text not null,
  hierarchy_level text not null default 'International',
  jurisdiction text,
  can_create_groups boolean not null default false,
  is_active boolean not null default true,
  appointed_by uuid not null references public.heirs_profiles(user_id),
  appointed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists heirs_leadership_appointments_user_active_idx
  on public.heirs_leadership_appointments(user_id,is_active);
alter table public.heirs_leadership_appointments enable row level security;
drop policy if exists "leaders can read own appointment" on public.heirs_leadership_appointments;
create policy "leaders can read own appointment" on public.heirs_leadership_appointments
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "general overseer can read all appointments" on public.heirs_leadership_appointments;
create policy "general overseer can read all appointments" on public.heirs_leadership_appointments
  for select to authenticated using (exists(select 1 from public.heirs_profiles p where p.user_id=(select auth.uid()) and p.role='general_overseer'));
revoke insert, update, delete on public.heirs_leadership_appointments from anon, authenticated;
grant select on public.heirs_leadership_appointments to authenticated;

create or replace function public.heirs_appoint_leader(
  target_user uuid, office_title text, hierarchy_level text default 'International',
  jurisdiction text default null, can_create_groups boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null or not exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.role='general_overseer') then
    raise exception 'Only the Setman / General Overseer can appoint leaders.';
  end if;
  if target_user is null or not exists(select 1 from public.heirs_profiles p where p.user_id=target_user) then
    raise exception 'Select a registered member account.';
  end if;
  if nullif(trim(office_title),'') is null then raise exception 'An office title is required.'; end if;
  insert into public.heirs_leadership_appointments(user_id,office_title,hierarchy_level,jurisdiction,can_create_groups,appointed_by)
  values(target_user,trim(office_title),coalesce(nullif(trim(hierarchy_level),''),'International'),nullif(trim(jurisdiction),''),coalesce(can_create_groups,false),auth.uid())
  returning id into new_id;
  return new_id;
end; $$;
revoke all on function public.heirs_appoint_leader(uuid,text,text,text,boolean) from public, anon;
grant execute on function public.heirs_appoint_leader(uuid,text,text,text,boolean) to authenticated;

create or replace function public.heirs_revoke_leadership_appointment(appointment_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists(select 1 from public.heirs_profiles p where p.user_id=auth.uid() and p.role='general_overseer') then
    raise exception 'Only the Setman / General Overseer can revoke appointments.';
  end if;
  update public.heirs_leadership_appointments set is_active=false,updated_at=now()
    where id=appointment_id and is_active=true;
  return found;
end; $$;
revoke all on function public.heirs_revoke_leadership_appointment(uuid) from public, anon;
grant execute on function public.heirs_revoke_leadership_appointment(uuid) to authenticated;

drop policy if exists "appointed leaders can create groups" on public.heirs_groups;
create policy "appointed leaders can create groups" on public.heirs_groups for insert to authenticated
  with check (exists(select 1 from public.heirs_leadership_appointments a
    where a.user_id=(select auth.uid()) and a.is_active=true and a.can_create_groups=true));

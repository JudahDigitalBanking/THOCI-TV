alter table public.heirs_profiles
  add column if not exists bio text,
  add column if not exists cover_url text,
  add column if not exists website_url text;

create or replace function public.thoci_connect_leadership_directory()
returns table(user_id uuid, office_title text, hierarchy_level text, jurisdiction text)
language sql stable security definer set search_path = public
as $$
  select a.user_id, a.office_title, a.hierarchy_level, a.jurisdiction
  from public.heirs_leadership_appointments a
  join public.heirs_profiles p on p.user_id = a.user_id
  where a.is_active = true and p.connect_enabled = true
  union all
  select p.user_id, 'Heir General • Founder & General Overseer', 'International', 'THE HEIRS OF CHRIST INTERNATIONAL'
  from public.heirs_profiles p
  where p.role = 'general_overseer' and p.connect_enabled = true
    and not exists (select 1 from public.heirs_leadership_appointments a where a.user_id=p.user_id and a.is_active=true);
$$;
revoke all on function public.thoci_connect_leadership_directory() from public, anon;
grant execute on function public.thoci_connect_leadership_directory() to authenticated;

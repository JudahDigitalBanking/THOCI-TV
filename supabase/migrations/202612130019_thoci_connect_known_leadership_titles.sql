create or replace function public.thoci_connect_leadership_directory()
returns table(user_id uuid, office_title text, hierarchy_level text, jurisdiction text)
language sql stable security definer set search_path = public
as $$
  with appointed as (
    select a.user_id, a.office_title, a.hierarchy_level, a.jurisdiction
    from public.heirs_leadership_appointments a
    join public.heirs_profiles p on p.user_id = a.user_id
    where a.is_active = true and p.connect_enabled = true
  ),
  roster(display_name, office_title, hierarchy_level, jurisdiction) as (
    values
      ('Prophetess Aduragbemi Judah','Deputy General Overseer','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Reverend Mother Olufunke Owobamirin','First Vice President','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Pastor Samuel Olaniyi','Second Vice President','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Elder Olugboyega Owobamirin','Grand Patron','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Pastor Abidemi David','Youth President','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Pastor Foluke Odewole','International Director of Children’s Ministry','International','THE HEIRS OF CHRIST INTERNATIONAL'),
      ('Prophetess Diane Mack','National Overseer','National','United States of America • THOCI USA'),
      ('Prophetess Vera Johnston','Regional Overseer','Regional','Reigerpark, South Africa • THOCI')
  ),
  named_leaders as (
    select p.user_id, r.office_title, r.hierarchy_level, r.jurisdiction
    from roster r
    join public.heirs_profiles p on lower(trim(p.display_name)) = lower(trim(r.display_name))
    where p.connect_enabled = true
      and not exists (select 1 from appointed a where a.user_id = p.user_id)
  ),
  general_overseer as (
    select p.user_id, 'Heir General • Founder & General Overseer'::text as office_title,
      'International'::text as hierarchy_level,
      'THE HEIRS OF CHRIST INTERNATIONAL'::text as jurisdiction
    from public.heirs_profiles p
    where p.role = 'general_overseer' and p.connect_enabled = true
      and not exists (select 1 from appointed a where a.user_id = p.user_id)
  )
  select * from appointed
  union all select * from named_leaders
  union all select * from general_overseer;
$$;
revoke all on function public.thoci_connect_leadership_directory() from public, anon;
grant execute on function public.thoci_connect_leadership_directory() to authenticated;

-- Backfill existing Supabase Auth users and appoint the existing THOCI owner account.
insert into public.heirs_profiles(user_id,display_name)
select u.id,coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'),''),nullif(split_part(coalesce(u.email,''),'@',1),''),'Heirs Member')
from auth.users u on conflict(user_id) do nothing;
insert into public.heirs_group_members(group_id,user_id,member_role)
select g.id,p.user_id,'member' from public.heirs_groups g cross join public.heirs_profiles p
where g.slug='heirs-general-assembly' on conflict(group_id,user_id) do nothing;
update public.heirs_profiles set role='general_overseer',updated_at=now()
where user_id=(select id from auth.users where lower(email)=lower('apostlesministries21@gmail.com') limit 1);
insert into public.heirs_group_members(group_id,user_id,member_role)
select g.id,p.user_id,'admin' from public.heirs_groups g
join public.heirs_profiles p on p.user_id=(select id from auth.users where lower(email)=lower('apostlesministries21@gmail.com') limit 1)
on conflict(group_id,user_id) do update set member_role='admin';

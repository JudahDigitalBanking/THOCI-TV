-- Protect privileged profile fields and prevent moving a message into a group the sender does not belong to.
revoke update on table public.heirs_profiles from authenticated;
grant update(display_name,avatar_url,country,city,department,updated_at) on table public.heirs_profiles to authenticated;
drop policy if exists "senders edit own messages" on public.heirs_messages;
create policy "senders edit own messages" on public.heirs_messages for update to authenticated
using (sender_id=auth.uid() or public.heirs_is_group_admin(group_id) or public.heirs_is_platform_admin())
with check ((sender_id=auth.uid() and public.heirs_is_member(group_id)) or public.heirs_is_group_admin(group_id) or public.heirs_is_platform_admin());
update public.heirs_profiles set display_name='Apostle Professor Judah One',updated_at=now()
where user_id=(select id from auth.users where lower(email)=lower('apostlesministries21@gmail.com') limit 1);

drop policy if exists heirs_conversation_member_read_marker on public.heirs_conversation_members;
create policy heirs_conversation_member_read_marker on public.heirs_conversation_members
for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
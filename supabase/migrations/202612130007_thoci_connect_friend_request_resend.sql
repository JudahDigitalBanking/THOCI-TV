drop policy if exists "requesters resend declined requests" on public.heirs_connect_friend_requests;
create policy "requesters resend declined requests" on public.heirs_connect_friend_requests
for update to authenticated
using (requester_id=auth.uid() and status in ('declined','cancelled'))
with check (requester_id=auth.uid() and status='pending');

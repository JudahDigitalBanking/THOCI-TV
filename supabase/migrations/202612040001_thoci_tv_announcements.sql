-- Allow visitors to read the announcement setting while keeping writes admin-only.
drop policy if exists "public read live stream setting" on public.thoci_settings;
create policy "public read live stream and announcements" on public.thoci_settings
for select to anon, authenticated
using (key in ('live_stream', 'announcements') or public.is_thoci_admin());

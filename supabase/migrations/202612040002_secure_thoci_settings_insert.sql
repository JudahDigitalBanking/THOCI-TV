-- Restrict settings inserts to verified THOCI administrators.
drop policy if exists "THOCI admins insert settings" on public.thoci_settings;
create policy "THOCI admins insert settings" on public.thoci_settings
for insert to authenticated
with check (public.is_thoci_admin());

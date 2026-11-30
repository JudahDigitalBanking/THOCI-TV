-- THOCI TV media storage setup
-- Run once in Supabase SQL Editor for project jqvwvayrjmwphgpdnrbm.
-- Public read is intentional so visitors can play published ministry media.
-- Only authenticated THOCI administrators may upload, replace, or delete files.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thoci-media',
  'thoci-media',
  true,
  524288000,
  array['video/mp4','video/webm','video/quicktime','audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav']
)
on conflict (id) do update
set public = true,
    file_size_limit = 524288000,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view THOCI media" on storage.objects;
create policy "Public can view THOCI media"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'thoci-media');

drop policy if exists "THOCI admins can upload media" on storage.objects;
create policy "THOCI admins can upload media"
on storage.objects for insert
to authenticated
with check (bucket_id = 'thoci-media' and public.is_thoci_admin());

drop policy if exists "THOCI admins can update media" on storage.objects;
create policy "THOCI admins can update media"
on storage.objects for update
to authenticated
using (bucket_id = 'thoci-media' and public.is_thoci_admin())
with check (bucket_id = 'thoci-media' and public.is_thoci_admin());

drop policy if exists "THOCI admins can delete media" on storage.objects;
create policy "THOCI admins can delete media"
on storage.objects for delete
to authenticated
using (bucket_id = 'thoci-media' and public.is_thoci_admin());

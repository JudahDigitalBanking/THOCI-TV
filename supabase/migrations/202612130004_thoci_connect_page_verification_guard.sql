create or replace function public.thoci_connect_force_unverified_page()
returns trigger
language plpgsql
set search_path=public
as $$
begin
  if current_user not in ('postgres','service_role','supabase_admin') then
    new.is_verified := false;
  end if;
  return new;
end;
$$;
drop trigger if exists thoci_connect_force_unverified_page on public.heirs_connect_pages;
create trigger thoci_connect_force_unverified_page
before insert or update on public.heirs_connect_pages
for each row execute function public.thoci_connect_force_unverified_page();
revoke all on function public.thoci_connect_force_unverified_page() from public,anon,authenticated;

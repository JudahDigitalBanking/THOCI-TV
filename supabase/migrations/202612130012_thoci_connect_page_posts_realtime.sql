do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_page_posts') then
    alter publication supabase_realtime add table public.heirs_connect_page_posts;
  end if;
end $$;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_friend_requests') then
    alter publication supabase_realtime add table public.heirs_connect_friend_requests;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_page_follows') then
    alter publication supabase_realtime add table public.heirs_connect_page_follows;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_stories') then
    alter publication supabase_realtime add table public.heirs_connect_stories;
  end if;
end $$;

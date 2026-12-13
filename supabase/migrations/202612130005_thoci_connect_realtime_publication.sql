do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_notifications') then
    alter publication supabase_realtime add table public.heirs_connect_notifications;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_messages') then
    alter publication supabase_realtime add table public.heirs_connect_messages;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_live_sessions') then
    alter publication supabase_realtime add table public.heirs_connect_live_sessions;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_posts') then
    alter publication supabase_realtime add table public.heirs_connect_posts;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_comments') then
    alter publication supabase_realtime add table public.heirs_connect_comments;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_reactions') then
    alter publication supabase_realtime add table public.heirs_connect_reactions;
  end if;
end $$;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='heirs_connect_follows') then
    alter publication supabase_realtime add table public.heirs_connect_follows;
  end if;
end $$;

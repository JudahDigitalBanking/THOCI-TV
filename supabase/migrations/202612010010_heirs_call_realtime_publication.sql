-- Publish call session inserts so members receive incoming call alerts in real time.
alter publication supabase_realtime add table public.heirs_call_sessions;

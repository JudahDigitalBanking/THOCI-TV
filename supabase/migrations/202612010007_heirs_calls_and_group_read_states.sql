-- HEIRS ONLINE CHURCH: call rooms and group read markers
-- Applied to THOCI-TV production on 2026-12-01; idempotent for replay.
create table if not exists public.heirs_call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid null references public.heirs_conversations(id) on delete cascade,
  group_id uuid null references public.heirs_groups(id) on delete cascade,
  call_type text not null default 'audio' check (call_type in ('audio','video','meeting')),
  status text not null default 'ringing' check (status in ('ringing','active','ended','missed','declined')),
  created_by uuid not null references public.heirs_profiles(user_id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint heirs_call_target_check check (
    (conversation_id is not null and group_id is null) or
    (conversation_id is null and group_id is not null)
  )
);
create table if not exists public.heirs_call_participants (
  call_id uuid not null references public.heirs_call_sessions(id) on delete cascade,
  user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
  participant_status text not null default 'invited' check (participant_status in ('invited','joined','declined','left','missed')),
  joined_at timestamptz,
  left_at timestamptz,
  primary key(call_id,user_id)
);
create table if not exists public.heirs_group_read_states (
  group_id uuid not null references public.heirs_groups(id) on delete cascade,
  user_id uuid not null references public.heirs_profiles(user_id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key(group_id,user_id)
);
alter table public.heirs_call_sessions enable row level security;
alter table public.heirs_call_participants enable row level security;
alter table public.heirs_group_read_states enable row level security;
drop policy if exists heirs_call_sessions_read on public.heirs_call_sessions;
create policy heirs_call_sessions_read on public.heirs_call_sessions for select to authenticated using (
  (conversation_id is not null and heirs_is_conversation_member(conversation_id)) or
  (group_id is not null and heirs_is_member(group_id))
);
drop policy if exists heirs_call_sessions_create on public.heirs_call_sessions;
create policy heirs_call_sessions_create on public.heirs_call_sessions for insert to authenticated with check (
  created_by=(select auth.uid()) and (
    (conversation_id is not null and heirs_is_conversation_member(conversation_id)) or
    (group_id is not null and heirs_is_member(group_id))
  )
);
drop policy if exists heirs_call_sessions_update on public.heirs_call_sessions;
create policy heirs_call_sessions_update on public.heirs_call_sessions for update to authenticated using (
  (conversation_id is not null and heirs_is_conversation_member(conversation_id)) or
  (group_id is not null and heirs_is_member(group_id))
) with check (
  (conversation_id is not null and heirs_is_conversation_member(conversation_id)) or
  (group_id is not null and heirs_is_member(group_id))
);
drop policy if exists heirs_call_participants_read on public.heirs_call_participants;
create policy heirs_call_participants_read on public.heirs_call_participants for select to authenticated using (
  exists (select 1 from public.heirs_call_sessions s where s.id=call_id and (
    (s.conversation_id is not null and heirs_is_conversation_member(s.conversation_id)) or
    (s.group_id is not null and heirs_is_member(s.group_id))
  ))
);
drop policy if exists heirs_call_participants_join on public.heirs_call_participants;
create policy heirs_call_participants_join on public.heirs_call_participants for insert to authenticated with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.heirs_call_sessions s where s.id=call_id and (
      (s.conversation_id is not null and heirs_is_conversation_member(s.conversation_id)) or
      (s.group_id is not null and heirs_is_member(s.group_id))
    )
  )
);
drop policy if exists heirs_call_participants_update on public.heirs_call_participants;
create policy heirs_call_participants_update on public.heirs_call_participants for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists heirs_group_read_states_read on public.heirs_group_read_states;
create policy heirs_group_read_states_read on public.heirs_group_read_states for select to authenticated using (heirs_is_member(group_id));
drop policy if exists heirs_group_read_states_manage on public.heirs_group_read_states;
create policy heirs_group_read_states_manage on public.heirs_group_read_states for all to authenticated using (user_id=(select auth.uid()) and heirs_is_member(group_id)) with check (user_id=(select auth.uid()) and heirs_is_member(group_id));
grant select,insert,update on public.heirs_call_sessions to authenticated;
grant select,insert,update on public.heirs_call_participants to authenticated;
grant select,insert,update on public.heirs_group_read_states to authenticated;

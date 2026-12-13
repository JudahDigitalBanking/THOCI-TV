create or replace function public.thoci_accept_connect_membership()
returns jsonb
language plpgsql
security definer
set search_path=public,auth
as $$
declare
  u auth.users%rowtype;
  p public.heirs_profiles%rowtype;
  v_consent text := 'I understand and agree that registering for THOCI Connect also registers me as a member of THE HEIRS OF CHRIST INTERNATIONAL. I consent to processing of my registration details for Connect and ministry membership. I have read the THOCI Privacy Policy and Data Deletion Instructions.';
begin
  select * into u from auth.users where id=auth.uid();
  if u.id is null then raise exception 'Sign in required'; end if;
  select * into p from public.heirs_profiles where user_id=u.id;
  if p.user_id is not null and lower(coalesce(p.membership_status,'active')) in ('suspended','banned','revoked','inactive') then
    raise exception 'This THOCI membership is not eligible for Connect activation. Please contact the ministry office.';
  end if;
  insert into public.heirs_profiles(user_id,display_name,connect_enabled,membership_status,membership_consent_at,membership_consent_version)
  values(u.id,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),split_part(u.email,'@',1),'THOCI Member'),true,'active',now(),'2026-12-13')
  on conflict(user_id) do update set connect_enabled=true,membership_consent_at=now(),membership_consent_version='2026-12-13';
  insert into public.thoci_connect_membership_consents(user_id,consent_text,consent_version,source)
  values(u.id,v_consent,'2026-12-13','thoci-connect-existing-account')
  on conflict(user_id) do update set accepted_at=now(),consent_version=excluded.consent_version,consent_text=excluded.consent_text,source=excluded.source;
  select * into p from public.heirs_profiles where user_id=u.id;
  return jsonb_build_object('user_id',p.user_id,'membership_number',p.membership_number,'membership_status',p.membership_status,'connect_enabled',p.connect_enabled);
end;
$$;
revoke all on function public.thoci_accept_connect_membership() from public,anon,authenticated;
grant execute on function public.thoci_accept_connect_membership() to authenticated;

create or replace function public.thoci_connect_after_auth_signup()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  v_consent text := 'I understand and agree that registering for THOCI Connect also registers me as a member of THE HEIRS OF CHRIST INTERNATIONAL. I consent to processing of my registration details for Connect and ministry membership. I have read the THOCI Privacy Policy and Data Deletion Instructions.';
begin
  if coalesce(new.raw_user_meta_data->>'thoci_membership_consent','false')='true' then
    insert into public.heirs_profiles(user_id,display_name,connect_enabled,membership_status,membership_consent_at,membership_consent_version)
    values(new.id,coalesce(nullif(new.raw_user_meta_data->>'full_name',''),split_part(new.email,'@',1),'THOCI Member'),true,'active',now(),'2026-12-13')
    on conflict(user_id) do update set connect_enabled=true,membership_consent_at=now(),membership_consent_version='2026-12-13';
    insert into public.thoci_connect_membership_consents(user_id,consent_text,consent_version,source)
    values(new.id,v_consent,'2026-12-13','thoci-connect-signup')
    on conflict(user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.thoci_connect_after_auth_signup() from public,anon,authenticated;

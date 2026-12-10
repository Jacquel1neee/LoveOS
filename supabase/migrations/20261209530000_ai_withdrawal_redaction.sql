alter function public.grant_ai_mediation_consent(uuid) set schema private;
revoke all on function private.grant_ai_mediation_consent(uuid) from public, anon, authenticated;

create function public.grant_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.ai_mediation_requests r
    where r.id = p_request_id and r.state = 'awaiting_consent'
      and r.couple_id in (select id from public.my_couple())
    for update
  ) then raise exception 'AI mediation consent cannot be granted'; end if;
  perform private.grant_ai_mediation_consent(p_request_id);
end;
$$;

create or replace function public.withdraw_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  request public.ai_mediation_requests%rowtype;
  session public.repair_sessions%rowtype;
begin
  select * into request from public.ai_mediation_requests r
  where r.id = p_request_id for update;
  if not found or request.couple_id not in (select id from public.my_couple()) then
    raise exception 'AI mediation consent cannot be withdrawn';
  end if;
  select * into session from public.repair_sessions r
  where r.id = request.session_id and r.couple_id = request.couple_id;
  if not found or actor not in (session.initiator_user_id, session.recipient_user_id) then
    raise exception 'AI mediation consent cannot be withdrawn';
  end if;
  update public.ai_mediation_consents
  set withdrawn_at = coalesce(withdrawn_at, now())
  where request_id = request.id;
  update public.ai_mediation_requests
  set state = 'consent_withdrawn', consent_withdrawn_at = now(),
      canonical_content = '{}'::jsonb, result = null, updated_at = now()
  where id = request.id;
end;
$$;

revoke all on function public.grant_ai_mediation_consent(uuid) from public, anon;
grant execute on function public.grant_ai_mediation_consent(uuid) to authenticated;

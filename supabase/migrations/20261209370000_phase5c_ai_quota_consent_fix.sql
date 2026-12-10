create or replace function public.reserve_ai_mediation_quota(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; consent_count integer; usage_count integer;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or actor<>request.requester_user_id then
    raise exception 'AI mediation request cannot start';
  end if;
  select count(*) into consent_count
  from public.ai_mediation_consents c
  where c.request_id=request.id
    and c.withdrawn_at is null
    and c.content_hash=request.content_hash;
  if consent_count<>2 then
    raise exception 'both partners must consent';
  end if;
  if request.state<> 'authorized' then
    raise exception 'AI mediation request cannot start';
  end if;
  select coalesce(sum(reservation_count),0) into usage_count
  from private.ai_mediation_usage u
  where u.day=current_date;
  if usage_count>=20 then
    update public.ai_mediation_requests set state='quota_exhausted',updated_at=now() where id=request.id;
    return false;
  end if;
  insert into private.ai_mediation_usage(day,actor_id,couple_id,reservation_count)
  values(current_date,actor,request.couple_id,1)
  on conflict(day,actor_id,couple_id) do update
  set reservation_count=private.ai_mediation_usage.reservation_count+1;
  update public.ai_mediation_requests set state='processing',updated_at=now() where id=request.id;
  return true;
end;
$$;

revoke all on function public.reserve_ai_mediation_quota(uuid) from public,anon;
grant execute on function public.reserve_ai_mediation_quota(uuid) to authenticated;

create or replace function public.withdraw_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; session public.repair_sessions%rowtype;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple()) then
    raise exception 'AI mediation consent cannot be withdrawn';
  end if;
  select * into session
  from public.repair_sessions r
  where r.id=request.session_id and r.couple_id=request.couple_id;
  if not found or actor not in(session.initiator_user_id,session.recipient_user_id) then
    raise exception 'AI mediation consent cannot be withdrawn';
  end if;
  update public.ai_mediation_consents set withdrawn_at=now()
  where request_id=request.id and approver_user_id=actor;
  update public.ai_mediation_requests
  set state='consent_withdrawn',consent_withdrawn_at=now(),result=null,updated_at=now()
  where id=request.id;
end;
$$;

revoke all on function public.withdraw_ai_mediation_consent(uuid) from public,anon;
grant execute on function public.withdraw_ai_mediation_consent(uuid) to authenticated;

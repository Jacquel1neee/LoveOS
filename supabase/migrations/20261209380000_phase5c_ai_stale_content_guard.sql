create function private.current_ai_canonical(p_session_id uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object(
    'session_id',r.id,
    'partner_a_perspective',(
      select jsonb_build_object(
        'what_happened',coalesce(p.what_happened,''),
        'feelings',coalesce(p.feelings,''),
        'perspective',coalesce(p.perspective,''),
        'needs',coalesce(p.needs,''),
        'hope_understood',coalesce(p.hope_understood,''),
        'willing_to_change',coalesce(p.willing_to_change,''),
        'preferred_next_step',coalesce(p.preferred_next_step,'')
      )
      from public.repair_perspectives p
      where p.session_id=r.id and p.author_user_id=r.initiator_user_id and p.shared=true
    ),
    'partner_b_perspective',(
      select jsonb_build_object(
        'what_happened',coalesce(p.what_happened,''),
        'feelings',coalesce(p.feelings,''),
        'perspective',coalesce(p.perspective,''),
        'needs',coalesce(p.needs,''),
        'hope_understood',coalesce(p.hope_understood,''),
        'willing_to_change',coalesce(p.willing_to_change,''),
        'preferred_next_step',coalesce(p.preferred_next_step,'')
      )
      from public.repair_perspectives p
      where p.session_id=r.id and p.author_user_id=r.recipient_user_id and p.shared=true
    )
  )
  from public.repair_sessions r
  where r.id=p_session_id;
$$;

revoke all on function private.current_ai_canonical(uuid) from public,anon,authenticated;

create or replace function public.grant_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; session public.repair_sessions%rowtype; canonical jsonb; current_hash text; approval_count integer;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple()) then
    raise exception 'AI mediation request unavailable';
  end if;
  select * into session
  from public.repair_sessions r
  where r.id=request.session_id and r.couple_id=request.couple_id;
  if not found or actor not in(session.initiator_user_id,session.recipient_user_id)
     or request.state not in('awaiting_consent','consent_withdrawn') then
    raise exception 'AI mediation consent cannot be granted';
  end if;
  canonical:=private.current_ai_canonical(session.id);
  current_hash:=encode(extensions.digest(canonical::text,'sha256'),'hex');
  if current_hash<>request.content_hash then
    update public.ai_mediation_requests set state='consent_withdrawn',consent_withdrawn_at=now(),updated_at=now()
    where id=request.id;
    raise exception 'AI content changed; reauthorization required';
  end if;
  insert into public.ai_mediation_consents(request_id,approver_user_id,content_hash,provider,model)
  values(p_request_id,actor,request.content_hash,request.provider,request.model)
  on conflict(request_id,approver_user_id) do update set
    content_hash=excluded.content_hash,provider=excluded.provider,model=excluded.model,
    granted_at=now(),withdrawn_at=null;
  update public.ai_mediation_requests set state='awaiting_consent',consent_withdrawn_at=null,updated_at=now()
  where id=request.id;
  select count(*) into approval_count
  from public.ai_mediation_consents c
  where c.request_id=request.id and c.withdrawn_at is null
    and c.content_hash=request.content_hash;
  if approval_count>=2 then
    update public.ai_mediation_requests set state='authorized',updated_at=now()
    where id=request.id;
  end if;
end;
$$;

create or replace function public.reserve_ai_mediation_quota(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; canonical jsonb; current_hash text; consent_count integer; usage_count integer;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or actor<>request.requester_user_id then
    raise exception 'AI mediation request cannot start';
  end if;
  canonical:=private.current_ai_canonical(request.session_id);
  current_hash:=encode(extensions.digest(canonical::text,'sha256'),'hex');
  if current_hash<>request.content_hash then
    update public.ai_mediation_requests set state='consent_withdrawn',consent_withdrawn_at=now(),updated_at=now()
    where id=request.id;
    raise exception 'AI content changed; reauthorization required';
  end if;
  select count(*) into consent_count
  from public.ai_mediation_consents c
  where c.request_id=request.id
    and c.withdrawn_at is null
    and c.content_hash=request.content_hash;
  if consent_count<>2 then raise exception 'both partners must consent'; end if;
  if request.state<> 'authorized' then raise exception 'AI mediation request cannot start'; end if;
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

create or replace function public.publish_ai_mediation_result(p_request_id uuid,p_result jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; canonical jsonb; current_hash text;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or actor<>request.requester_user_id or request.state<> 'processing' then
    raise exception 'AI mediation result cannot be published';
  end if;
  canonical:=private.current_ai_canonical(request.session_id);
  current_hash:=encode(extensions.digest(canonical::text,'sha256'),'hex');
  if current_hash<>request.content_hash then
    update public.ai_mediation_requests set state='consent_withdrawn',consent_withdrawn_at=now(),result=null,updated_at=now()
    where id=request.id;
    raise exception 'AI content changed; result discarded';
  end if;
  if p_result is null or jsonb_typeof(p_result)<> 'object'
     or p_result ? 'html'
     or length(p_result::text)>100000 then
    raise exception 'invalid AI mediation result';
  end if;
  update public.ai_mediation_requests set state='completed',result=p_result,updated_at=now()
  where id=request.id;
end;
$$;

revoke all on function public.grant_ai_mediation_consent(uuid) from public,anon;
revoke all on function public.reserve_ai_mediation_quota(uuid) from public,anon;
revoke all on function public.publish_ai_mediation_result(uuid,jsonb) from public,anon;
grant execute on function public.grant_ai_mediation_consent(uuid) to authenticated;
grant execute on function public.reserve_ai_mediation_quota(uuid) to authenticated;
grant execute on function public.publish_ai_mediation_result(uuid,jsonb) to authenticated;

create table public.ai_mediation_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  requester_user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check(provider in ('ollama-local','cloudflare-workers-ai','unconfigured')),
  model text not null check(char_length(btrim(model)) between 1 and 120),
  content_hash text not null check(char_length(content_hash)=64),
  canonical_content jsonb not null,
  state text not null check(state in (
    'draft','awaiting_consent','authorized','processing','completed',
    'consent_withdrawn','failed','timed_out','cancelled','quota_exhausted',
    'provider_unavailable','invalid_response'
  )),
  result jsonb,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  consent_withdrawn_at timestamptz,
  unique(requester_user_id,idempotency_key)
);

create table public.ai_mediation_consents (
  request_id uuid not null references public.ai_mediation_requests(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  content_hash text not null check(char_length(content_hash)=64),
  provider text not null,
  model text not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  primary key(request_id,approver_user_id)
);

create table private.ai_mediation_usage (
  day date not null,
  actor_id uuid not null references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  reservation_count integer not null default 0 check(reservation_count between 0 and 100),
  primary key(day,actor_id,couple_id)
);

alter table public.ai_mediation_requests enable row level security;
alter table public.ai_mediation_consents enable row level security;
revoke all on public.ai_mediation_requests,public.ai_mediation_consents
  from public,anon,authenticated;
grant select on public.ai_mediation_requests,public.ai_mediation_consents
  to authenticated;

create policy ai_mediation_request_read on public.ai_mediation_requests
  for select to authenticated using(
    public.is_verified_account()
    and couple_id in(select id from public.my_couple())
  );
create policy ai_mediation_consent_read on public.ai_mediation_consents
  for select to authenticated using(
    public.is_verified_account()
    and request_id in(
      select id from public.ai_mediation_requests r
      where r.couple_id in(select id from public.my_couple())
    )
  );

create function public.create_ai_mediation_request(
  p_session_id uuid,
  p_provider text,
  p_model text,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  actor uuid:=auth.uid();
  couple uuid;
  session public.repair_sessions%rowtype;
  existing public.ai_mediation_requests%rowtype;
  canonical jsonb;
  content_hash text;
  result uuid:=gen_random_uuid();
begin
  if p_idempotency_key is null or p_provider not in('ollama-local','cloudflare-workers-ai')
     or char_length(btrim(coalesce(p_model,''))) not between 1 and 120 then
    raise exception 'invalid AI mediation request';
  end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id=m.couple_id and c.status='active'
  where m.user_id=actor;
  if couple is null then raise exception 'active couple required'; end if;
  select * into session
  from public.repair_sessions r
  where r.id=p_session_id and r.couple_id=couple
  for update;
  if not found or session.state not in('accepted','active','need_more_time') then
    raise exception 'repair session not available for AI';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_idempotency_key::text,0));
  select * into existing
  from public.ai_mediation_requests r
  where r.requester_user_id=actor and r.idempotency_key=p_idempotency_key;
  if found then
    if existing.session_id<>p_session_id or existing.provider<>p_provider or existing.model<>p_model then
      raise exception 'idempotency key already used for a different request';
    end if;
    return existing.id;
  end if;

  canonical:=jsonb_build_object(
    'session_id',session.id,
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
      where p.session_id=session.id and p.author_user_id=session.initiator_user_id and p.shared=true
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
      where p.session_id=session.id and p.author_user_id=session.recipient_user_id and p.shared=true
    )
  );
  content_hash:=encode(extensions.digest(canonical::text,'sha256'),'hex');
  insert into public.ai_mediation_requests(
    id,session_id,couple_id,requester_user_id,provider,model,
    content_hash,canonical_content,state,idempotency_key
  ) values(
    result,session.id,couple,actor,p_provider,p_model,
    content_hash,canonical,'awaiting_consent',p_idempotency_key
  );
  return result;
end;
$$;

create function public.grant_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; session public.repair_sessions%rowtype; approval_count integer;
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

create function public.withdraw_ai_mediation_consent(p_request_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or request.requester_user_id<>actor
     and actor not in(select approver_user_id from public.ai_mediation_consents c where c.request_id=request.id) then
    raise exception 'AI mediation consent cannot be withdrawn';
  end if;
  update public.ai_mediation_consents set withdrawn_at=now()
  where request_id=request.id and approver_user_id=actor;
  update public.ai_mediation_requests
  set state='consent_withdrawn',consent_withdrawn_at=now(),result=null,updated_at=now()
  where id=request.id;
end;
$$;

create function public.reserve_ai_mediation_quota(p_request_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype; usage_count integer;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or actor<>request.requester_user_id or request.state<> 'authorized' then
    raise exception 'AI mediation request cannot start';
  end if;
  if 2<>(select count(*) from public.ai_mediation_consents c where c.request_id=request.id and c.withdrawn_at is null) then
    raise exception 'both partners must consent';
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

create function public.publish_ai_mediation_result(p_request_id uuid,p_result jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); request public.ai_mediation_requests%rowtype;
begin
  select * into request
  from public.ai_mediation_requests r
  where r.id=p_request_id
  for update;
  if not found or request.couple_id not in(select id from public.my_couple())
     or actor<>request.requester_user_id or request.state<> 'processing' then
    raise exception 'AI mediation result cannot be published';
  end if;
  if p_result is null or jsonb_typeof(p_result)<> 'object'
     or p_result ? 'programs'
     or p_result ? 'shell'
     or length(p_result::text)>100000 then
    raise exception 'invalid AI mediation result';
  end if;
  update public.ai_mediation_requests set state='completed',result=p_result,updated_at=now()
  where id=request.id;
end;
$$;

revoke all on public.ai_mediation_requests,public.ai_mediation_consents
  from public,anon;
revoke all on function public.create_ai_mediation_request(uuid,text,text,uuid) from public,anon;
revoke all on function public.grant_ai_mediation_consent(uuid) from public,anon;
revoke all on function public.withdraw_ai_mediation_consent(uuid) from public,anon;
revoke all on function public.reserve_ai_mediation_quota(uuid) from public,anon;
revoke all on function public.publish_ai_mediation_result(uuid,jsonb) from public,anon;
revoke all on table private.ai_mediation_usage from public,anon,authenticated;

grant execute on function public.create_ai_mediation_request(uuid,text,text,uuid) to authenticated;
grant execute on function public.grant_ai_mediation_consent(uuid) to authenticated;
grant execute on function public.withdraw_ai_mediation_consent(uuid) to authenticated;
grant execute on function public.reserve_ai_mediation_quota(uuid) to authenticated;
grant execute on function public.publish_ai_mediation_result(uuid,jsonb) to authenticated;

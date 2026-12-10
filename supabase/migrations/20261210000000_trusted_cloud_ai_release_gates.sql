create table private.cloud_ai_daily_usage (
  day date not null,
  actor_id uuid not null references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  reservation_count integer not null check (reservation_count between 1 and 20),
  primary key (day, actor_id, couple_id)
);
revoke all on private.cloud_ai_daily_usage from public, anon, authenticated, service_role;

create table private.cloud_ai_circuit_breaker (
  singleton boolean primary key default true check (singleton),
  failure_count integer not null default 0 check (failure_count between 0 and 3),
  window_started_at timestamptz,
  opened_until timestamptz
);
insert into private.cloud_ai_circuit_breaker(singleton) values (true);
revoke all on private.cloud_ai_circuit_breaker from public, anon, authenticated, service_role;

create or replace function private.trusted_cloud_ai_authorized(
  p_request public.ai_mediation_requests, p_actor uuid, p_session_id uuid
) returns boolean language sql stable security definer set search_path = ''
as $$
  select p_actor = p_request.requester_user_id
    and p_request.provider = 'cloudflare-workers-ai'
    and p_request.model = '@cf/aisingapore/gemma-sea-lion-v4-27b-it'
    and exists (
      select 1 from auth.users u
      join auth.sessions s on s.user_id = u.id and s.id = p_session_id
      join private.beta_signup_allowlist b on b.email = lower(btrim(u.email))
      where u.id = p_actor and u.email_confirmed_at is not null
        and not coalesce(u.is_anonymous, false)
        and (s.not_after is null or s.not_after > clock_timestamp())
    )
    and exists (
      select 1 from public.couples c
      join private.active_members m on m.couple_id = c.id and m.user_id = p_actor
      where c.id = p_request.couple_id and c.status = 'active'
        and (select count(distinct consent.approver_user_id)
             from public.ai_mediation_consents consent
             where consent.request_id = p_request.id
               and consent.approver_user_id in (c.first_user, c.second_user)
               and consent.withdrawn_at is null
               and consent.provider = p_request.provider
               and consent.model = p_request.model
               and consent.content_hash = p_request.content_hash) = 2
    )
    and private.current_ai_canonical(p_request.session_id) = p_request.canonical_content
    and encode(extensions.digest(p_request.canonical_content::text, 'sha256'), 'hex')
        = p_request.content_hash;
$$;
revoke all on function private.trusted_cloud_ai_authorized(public.ai_mediation_requests, uuid, uuid)
  from public, anon, authenticated, service_role;

create or replace function public.create_ai_mediation_request(
  p_session_id uuid, p_provider text, p_model text, p_idempotency_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if p_provider = 'cloudflare-workers-ai'
     and p_model <> '@cf/aisingapore/gemma-sea-lion-v4-27b-it' then
    raise exception 'unsupported Cloudflare AI model';
  end if;
  if not public.is_verified_account() then
    raise exception 'verified account required';
  end if;
  if p_provider = 'ollama-local' and not coalesce((
    select local_inference_enabled from private.ai_development_settings where singleton
  ), false) then
    raise exception 'local AI unavailable';
  end if;
  return private.create_ai_mediation_request(
    p_session_id, p_provider, p_model, p_idempotency_key
  );
end;
$$;

create or replace function public.begin_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
  quota_day date := (now() at time zone 'UTC')::date;
  global_usage bigint;
  actor_usage bigint;
  couple_usage bigint;
  breaker private.cloud_ai_circuit_breaker%rowtype;
begin
  select r.couple_id into request_couple
  from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request
  from public.ai_mediation_requests r where r.id = p_request_id for update;
  if not found or request.state <> 'authorized'
     or not private.trusted_cloud_ai_authorized(request, p_actor, p_session_id)
     or octet_length(request.canonical_content::text) > 4096 then
    raise exception 'AI request unavailable';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('cloud-ai-quota:' || quota_day::text, 0)
  );
  select * into breaker
  from private.cloud_ai_circuit_breaker b where b.singleton for update;
  if breaker.opened_until > clock_timestamp() then
    return jsonb_build_object('started', false, 'reason', 'circuit_open');
  end if;

  select count(*) into global_usage
  from private.cloud_ai_quota_reservations q where q.day = quota_day;
  select coalesce(sum(u.reservation_count), 0) into actor_usage
  from private.cloud_ai_daily_usage u
  where u.day = quota_day and u.actor_id = p_actor;
  select coalesce(sum(u.reservation_count), 0) into couple_usage
  from private.cloud_ai_daily_usage u
  where u.day = quota_day and u.couple_id = request.couple_id;

  if global_usage >= 20 or actor_usage >= 3 or couple_usage >= 5 then
    update public.ai_mediation_requests
    set state = 'quota_exhausted', updated_at = now()
    where id = request.id;
    return jsonb_build_object('started', false, 'reason', 'quota_exhausted');
  end if;

  insert into private.cloud_ai_quota_reservations(request_id, day)
  values (request.id, quota_day);
  insert into private.cloud_ai_daily_usage(day, actor_id, couple_id, reservation_count)
  values (quota_day, p_actor, request.couple_id, 1)
  on conflict (day, actor_id, couple_id) do update
  set reservation_count = private.cloud_ai_daily_usage.reservation_count + 1;
  update public.ai_mediation_requests
  set state = 'processing', updated_at = now()
  where id = request.id;
  return jsonb_build_object('started', true, 'content', request.canonical_content);
end;
$$;

create or replace function public.publish_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid, p_result jsonb
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
begin
  select r.couple_id into request_couple
  from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request
  from public.ai_mediation_requests r where r.id = p_request_id for update;
  if not found or request.state <> 'processing'
     or not private.trusted_cloud_ai_authorized(request, p_actor, p_session_id) then
    raise exception 'AI result unavailable';
  end if;
  if p_result is null or jsonb_typeof(p_result) <> 'object'
     or octet_length(p_result::text) > 100000 then
    raise exception 'invalid AI result';
  end if;
  update public.ai_mediation_requests
  set state = 'completed', result = p_result, updated_at = now()
  where id = request.id;
  update private.cloud_ai_circuit_breaker
  set failure_count = 0, window_started_at = null, opened_until = null
  where singleton;
end;
$$;

create or replace function public.fail_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_state text
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
begin
  if p_state not in ('failed', 'timed_out', 'provider_unavailable', 'invalid_response') then
    raise exception 'invalid AI failure state';
  end if;
  select * into request
  from public.ai_mediation_requests r
  where r.id = p_request_id and r.requester_user_id = p_actor
    and r.provider = 'cloudflare-workers-ai' and r.state = 'processing'
  for update;
  if not found then return; end if;

  update public.ai_mediation_requests
  set state = p_state, updated_at = now()
  where id = request.id;
  if p_state not in ('timed_out', 'provider_unavailable', 'invalid_response') then
    return;
  end if;

  update private.cloud_ai_circuit_breaker b
  set failure_count = case
        when b.window_started_at <= now() - interval '10 minutes' then 1
        else least(b.failure_count + 1, 3)
      end,
      window_started_at = case
        when b.window_started_at <= now() - interval '10 minutes' then now()
        else coalesce(b.window_started_at, now())
      end,
      opened_until = case
        when (case
          when b.window_started_at <= now() - interval '10 minutes' then 1
          else least(b.failure_count + 1, 3)
        end) >= 3 then now() + interval '15 minutes'
        else b.opened_until
      end
  where b.singleton;
end;
$$;

revoke all on function public.begin_trusted_cloud_ai(uuid, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.publish_trusted_cloud_ai(uuid, uuid, uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.fail_trusted_cloud_ai(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.begin_trusted_cloud_ai(uuid, uuid, uuid) to service_role;
grant execute on function public.publish_trusted_cloud_ai(uuid, uuid, uuid, jsonb) to service_role;
grant execute on function public.fail_trusted_cloud_ai(uuid, uuid, text) to service_role;

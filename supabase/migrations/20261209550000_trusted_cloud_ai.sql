create function private.trusted_cloud_ai_authorized(
  p_request public.ai_mediation_requests, p_actor uuid, p_session_id uuid
) returns boolean language sql stable security definer set search_path = ''
as $$
  select p_actor = p_request.requester_user_id
    and p_request.provider = 'cloudflare-workers-ai'
    and p_request.model = '@cf/openai/gpt-oss-20b'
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

create function public.begin_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
  quota_day date := (now() at time zone 'UTC')::date;
  usage_count bigint;
begin
  select r.couple_id into request_couple from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request from public.ai_mediation_requests r where r.id = p_request_id for update;
  if not found or request.state <> 'authorized'
     or not private.trusted_cloud_ai_authorized(request, p_actor, p_session_id)
     or octet_length(request.canonical_content::text) > 16384 then
    raise exception 'AI request unavailable';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ai-quota:' || quota_day::text, 0)
  );
  select coalesce(sum(u.reservation_count), 0) into usage_count
  from private.ai_mediation_usage u where u.day = quota_day;
  if usage_count >= 20 then
    update public.ai_mediation_requests set state = 'quota_exhausted', updated_at = now()
    where id = request.id;
    return jsonb_build_object('started', false);
  end if;
  insert into private.ai_mediation_usage(day, actor_id, couple_id, reservation_count)
  values(quota_day, p_actor, request.couple_id, 1)
  on conflict(day, actor_id, couple_id) do update
  set reservation_count = private.ai_mediation_usage.reservation_count + 1;
  update public.ai_mediation_requests set state = 'processing', updated_at = now()
  where id = request.id;
  return jsonb_build_object('started', true, 'content', request.canonical_content);
end;
$$;

create function public.publish_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid, p_result jsonb
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
begin
  select r.couple_id into request_couple from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request from public.ai_mediation_requests r where r.id = p_request_id for update;
  if not found or request.state <> 'processing'
     or not private.trusted_cloud_ai_authorized(request, p_actor, p_session_id) then
    raise exception 'AI result unavailable';
  end if;
  if p_result is null or jsonb_typeof(p_result) <> 'object'
     or octet_length(p_result::text) > 100000 then
    raise exception 'invalid AI result';
  end if;
  update public.ai_mediation_requests set state = 'completed', result = p_result, updated_at = now()
  where id = request.id;
end;
$$;

create function public.fail_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_state text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_state not in ('failed', 'timed_out', 'provider_unavailable', 'invalid_response') then
    raise exception 'invalid AI failure state';
  end if;
  update public.ai_mediation_requests r set state = p_state, updated_at = now()
  where r.id = p_request_id and r.requester_user_id = p_actor
    and r.provider = 'cloudflare-workers-ai' and r.state = 'processing';
end;
$$;

revoke all on function public.begin_trusted_cloud_ai(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.publish_trusted_cloud_ai(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.fail_trusted_cloud_ai(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.begin_trusted_cloud_ai(uuid, uuid, uuid) to service_role;
grant execute on function public.publish_trusted_cloud_ai(uuid, uuid, uuid, jsonb) to service_role;
grant execute on function public.fail_trusted_cloud_ai(uuid, uuid, text) to service_role;

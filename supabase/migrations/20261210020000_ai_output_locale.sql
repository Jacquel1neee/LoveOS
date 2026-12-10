alter table public.ai_mediation_requests
  add column output_locale text not null default 'en'
  check (output_locale in ('zh-CN', 'zh-TW', 'en', 'ms'));

alter table public.ai_mediation_consents
  add column output_locale text not null default 'en'
  check (output_locale in ('zh-CN', 'zh-TW', 'en', 'ms'));

create function private.bind_ai_output_locale()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare requested_locale text;
begin
  if tg_table_name = 'ai_mediation_requests' then
    if tg_op = 'INSERT' then
      requested_locale := current_setting('loveos.ai_output_locale', true);
      if requested_locale not in ('zh-CN', 'zh-TW', 'en', 'ms') then
        raise exception 'unsupported AI output locale';
      end if;
      new.output_locale := requested_locale;
    elsif new.output_locale is distinct from old.output_locale then
      raise exception 'AI output locale is immutable';
    end if;
  else
    select r.output_locale into requested_locale
    from public.ai_mediation_requests r where r.id = new.request_id;
    if requested_locale is null then raise exception 'AI request unavailable'; end if;
    new.output_locale := requested_locale;
  end if;
  return new;
end;
$$;
revoke all on function private.bind_ai_output_locale() from public, anon, authenticated, service_role;

create trigger bind_ai_request_output_locale
before insert or update on public.ai_mediation_requests
for each row execute function private.bind_ai_output_locale();

create trigger bind_ai_consent_output_locale
before insert or update on public.ai_mediation_consents
for each row execute function private.bind_ai_output_locale();

drop function public.create_ai_mediation_request(uuid, text, text, uuid);

create function public.create_ai_mediation_request(
  p_session_id uuid,
  p_provider text,
  p_model text,
  p_idempotency_key uuid,
  p_output_locale text
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare request_id uuid; stored_locale text;
begin
  if p_output_locale not in ('zh-CN', 'zh-TW', 'en', 'ms') then
    raise exception 'unsupported AI output locale';
  end if;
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
  perform pg_catalog.set_config('loveos.ai_output_locale', p_output_locale, true);
  request_id := private.create_ai_mediation_request(
    p_session_id, p_provider, p_model, p_idempotency_key
  );
  select r.output_locale into stored_locale
    from public.ai_mediation_requests r where r.id = request_id;
  if stored_locale is distinct from p_output_locale then
    raise exception 'idempotency key already used with a different AI output locale';
  end if;
  return request_id;
end;
$$;
revoke all on function public.create_ai_mediation_request(uuid, text, text, uuid, text)
  from public, anon;
grant execute on function public.create_ai_mediation_request(uuid, text, text, uuid, text)
  to authenticated;

create function public.create_ai_mediation_request(
  p_session_id uuid, p_provider text, p_model text, p_idempotency_key uuid
) returns uuid language sql security definer set search_path = ''
as $$
  select public.create_ai_mediation_request(
    p_session_id, p_provider, p_model, p_idempotency_key, 'en'
  );
$$;
revoke all on function public.create_ai_mediation_request(uuid, text, text, uuid)
  from public, anon;
grant execute on function public.create_ai_mediation_request(uuid, text, text, uuid)
  to authenticated;

create or replace function private.trusted_cloud_ai_authorized(
  p_request public.ai_mediation_requests, p_actor uuid, p_session_id uuid
) returns boolean language sql stable security definer set search_path = ''
as $$
  select p_actor = p_request.requester_user_id
    and p_request.provider = 'cloudflare-workers-ai'
    and p_request.model = '@cf/aisingapore/gemma-sea-lion-v4-27b-it'
    and p_request.output_locale in ('zh-CN', 'zh-TW', 'en', 'ms')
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
               and consent.content_hash = p_request.content_hash
               and consent.output_locale = p_request.output_locale) = 2
    )
    and private.current_ai_canonical(p_request.session_id) = p_request.canonical_content
    and encode(extensions.digest(p_request.canonical_content::text, 'sha256'), 'hex')
        = p_request.content_hash;
$$;
revoke all on function private.trusted_cloud_ai_authorized(public.ai_mediation_requests, uuid, uuid)
  from public, anon, authenticated, service_role;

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
  select r.couple_id into request_couple from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request from public.ai_mediation_requests r where r.id = p_request_id for update;
  if not found or request.state <> 'authorized'
     or not private.trusted_cloud_ai_authorized(request, p_actor, p_session_id)
     or octet_length(request.canonical_content::text) > 4096 then
    raise exception 'AI request unavailable';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cloud-ai-quota:' || quota_day::text, 0));
  select * into breaker from private.cloud_ai_circuit_breaker b where b.singleton for update;
  if breaker.opened_until > clock_timestamp() then
    return jsonb_build_object('started', false, 'reason', 'circuit_open');
  end if;
  select count(*) into global_usage from private.cloud_ai_quota_reservations q where q.day = quota_day;
  select coalesce(sum(u.reservation_count), 0) into actor_usage
    from private.cloud_ai_daily_usage u where u.day = quota_day and u.actor_id = p_actor;
  select coalesce(sum(u.reservation_count), 0) into couple_usage
    from private.cloud_ai_daily_usage u where u.day = quota_day and u.couple_id = request.couple_id;
  if global_usage >= 20 or actor_usage >= 3 or couple_usage >= 5 then
    update public.ai_mediation_requests set state = 'quota_exhausted', updated_at = now() where id = request.id;
    return jsonb_build_object('started', false, 'reason', 'quota_exhausted');
  end if;
  insert into private.cloud_ai_quota_reservations(request_id, day) values (request.id, quota_day);
  insert into private.cloud_ai_daily_usage(day, actor_id, couple_id, reservation_count)
    values (quota_day, p_actor, request.couple_id, 1)
    on conflict (day, actor_id, couple_id) do update
    set reservation_count = private.cloud_ai_daily_usage.reservation_count + 1;
  update public.ai_mediation_requests set state = 'processing', updated_at = now() where id = request.id;
  return jsonb_build_object(
    'started', true, 'content', request.canonical_content, 'output_locale', request.output_locale
  );
end;
$$;

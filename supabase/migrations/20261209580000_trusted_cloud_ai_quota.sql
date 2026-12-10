create table private.cloud_ai_quota_reservations (
  request_id uuid primary key,
  day date not null
);
create index cloud_ai_quota_reservations_day_idx on private.cloud_ai_quota_reservations(day);
revoke all on private.cloud_ai_quota_reservations from public, anon, authenticated, service_role;

create or replace function public.begin_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
  quota_day date := (now() at time zone 'UTC')::date;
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
    pg_catalog.hashtextextended('cloud-ai-quota:' || quota_day::text, 0)
  );
  if (select count(*) from private.cloud_ai_quota_reservations q where q.day = quota_day) >= 20 then
    update public.ai_mediation_requests set state = 'quota_exhausted', updated_at = now()
    where id = request.id;
    return jsonb_build_object('started', false);
  end if;
  insert into private.cloud_ai_quota_reservations(request_id, day)
  values(request.id, quota_day);
  update public.ai_mediation_requests set state = 'processing', updated_at = now()
  where id = request.id;
  return jsonb_build_object('started', true, 'content', request.canonical_content);
end;
$$;

create function public.expire_stale_trusted_cloud_ai()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  stale_id uuid;
  expired integer := 0;
begin
  for stale_id in
    select r.id from public.ai_mediation_requests r
    where r.provider = 'cloudflare-workers-ai' and r.state = 'processing'
      and r.updated_at <= now() - interval '5 minutes'
    order by r.id limit 100 for update skip locked
  loop
    update public.ai_mediation_requests set state = 'timed_out', updated_at = now()
    where id = stale_id;
    expired := expired + 1;
  end loop;
  return expired;
end;
$$;
revoke all on function public.expire_stale_trusted_cloud_ai() from public, anon, authenticated;
grant execute on function public.expire_stale_trusted_cloud_ai() to service_role;

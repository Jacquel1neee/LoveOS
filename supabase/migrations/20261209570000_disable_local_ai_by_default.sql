create table private.ai_development_settings (
  singleton boolean primary key default true check (singleton),
  local_inference_enabled boolean not null default false
);
insert into private.ai_development_settings(singleton) values (true);
revoke all on private.ai_development_settings from public, anon, authenticated, service_role;

create or replace function public.create_ai_mediation_request(
  p_session_id uuid, p_provider text, p_model text, p_idempotency_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if p_provider = 'ollama-local' and not coalesce((
    select local_inference_enabled from private.ai_development_settings where singleton
  ), false) then raise exception 'local AI unavailable'; end if;
  return private.create_ai_mediation_request(p_session_id, p_provider, p_model, p_idempotency_key);
end;
$$;

create or replace function public.reserve_ai_mediation_quota(p_request_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce((
    select local_inference_enabled from private.ai_development_settings where singleton
  ), false) then raise exception 'local AI unavailable'; end if;
  if not exists (
    select 1 from public.ai_mediation_requests r
    where r.id = p_request_id and r.provider = 'ollama-local'
      and r.couple_id in (select id from public.my_couple())
    for update
  ) then raise exception 'local AI request required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('ai-quota:' || current_date::text, 0)
  );
  return private.reserve_ai_mediation_quota(p_request_id);
end;
$$;

create or replace function public.publish_ai_mediation_result(p_request_id uuid, p_result jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce((
    select local_inference_enabled from private.ai_development_settings where singleton
  ), false) then raise exception 'local AI unavailable'; end if;
  if not exists (
    select 1 from public.ai_mediation_requests r
    where r.id = p_request_id and r.provider = 'ollama-local'
      and r.couple_id in (select id from public.my_couple())
    for update
  ) then raise exception 'local AI request required'; end if;
  perform private.publish_ai_mediation_result(p_request_id, p_result);
end;
$$;

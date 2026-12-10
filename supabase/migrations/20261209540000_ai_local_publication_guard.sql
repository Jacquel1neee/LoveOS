alter function public.reserve_ai_mediation_quota(uuid) set schema private;
alter function public.publish_ai_mediation_result(uuid, jsonb) set schema private;
revoke all on function private.reserve_ai_mediation_quota(uuid) from public, anon, authenticated;
revoke all on function private.publish_ai_mediation_result(uuid, jsonb) from public, anon, authenticated;

create function public.reserve_ai_mediation_quota(p_request_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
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

create function public.publish_ai_mediation_result(p_request_id uuid, p_result jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.ai_mediation_requests r
    where r.id = p_request_id and r.provider = 'ollama-local'
      and r.couple_id in (select id from public.my_couple())
    for update
  ) then raise exception 'local AI request required'; end if;
  perform private.publish_ai_mediation_result(p_request_id, p_result);
end;
$$;

revoke all on function public.reserve_ai_mediation_quota(uuid) from public, anon;
revoke all on function public.publish_ai_mediation_result(uuid, jsonb) from public, anon;
grant execute on function public.reserve_ai_mediation_quota(uuid) to authenticated;
grant execute on function public.publish_ai_mediation_result(uuid, jsonb) to authenticated;

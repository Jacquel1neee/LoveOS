create function public.check_trusted_cloud_ai(
  p_request_id uuid, p_actor uuid, p_session_id uuid
) returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  request public.ai_mediation_requests%rowtype;
  request_couple uuid;
begin
  select r.couple_id into request_couple from public.ai_mediation_requests r where r.id = p_request_id;
  perform 1 from public.couples c where c.id = request_couple for update;
  select * into request from public.ai_mediation_requests r where r.id = p_request_id for update;
  return found and request.state = 'processing'
    and private.trusted_cloud_ai_authorized(request, p_actor, p_session_id);
end;
$$;
revoke all on function public.check_trusted_cloud_ai(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.check_trusted_cloud_ai(uuid, uuid, uuid) to service_role;

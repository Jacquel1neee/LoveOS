create or replace function public.expire_stale_trusted_cloud_ai()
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
  delete from private.cloud_ai_quota_reservations
  where day < (now() at time zone 'UTC')::date;
  delete from private.cloud_ai_daily_usage
  where day < (now() at time zone 'UTC')::date;
  return expired;
end;
$$;

revoke all on function public.expire_stale_trusted_cloud_ai()
  from public, anon, authenticated;
grant execute on function public.expire_stale_trusted_cloud_ai() to service_role;

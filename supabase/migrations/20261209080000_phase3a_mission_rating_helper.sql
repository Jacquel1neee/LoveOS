create or replace function private.jsonb_object_length(value jsonb)
returns integer
language sql immutable set search_path = ''
as $$
  select count(*)::integer from pg_catalog.jsonb_object_keys(value);
$$;
revoke all on function private.jsonb_object_length(jsonb) from public, anon, authenticated;

alter function public.transition_mission_task(uuid, text, jsonb) set search_path = 'private';

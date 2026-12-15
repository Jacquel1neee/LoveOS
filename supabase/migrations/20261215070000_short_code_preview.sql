-- Apply the same private short-token mapping to the invitation preview.
-- Keep the original preview's verification, blocking, expiry and return contract.
create table private.loveos_invitation_preview_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check(attempts between 1 and 30)
);
alter table private.loveos_invitation_preview_attempts enable row level security;
revoke all on private.loveos_invitation_preview_attempts from public,anon,authenticated;

create function private.loveos_preview_token(p_token text)
returns text language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); normalized text:=lower(btrim(p_token)); allowed boolean;
begin
  if normalized ~ '^[a-z0-9]{6}$' and actor is not null and public.is_verified_account() then
    -- A separate limit avoids consuming the original acceptance-attempt budget.
    insert into private.loveos_invitation_preview_attempts as a(user_id,window_start,attempts)
      values(actor,now(),1)
      on conflict(user_id) do update set
        window_start=case when a.window_start<=now()-interval '1 hour' then now() else a.window_start end,
        attempts=case when a.window_start<=now()-interval '1 hour' then 1 else a.attempts+1 end
      where a.window_start<=now()-interval '1 hour' or a.attempts<30
      returning true into allowed;
    if not coalesce(allowed,false) then raise exception 'invitation preview rate limited'; end if;
    return private.loveos_short_token(normalized);
  end if;
  return normalized;
end $$;
revoke all on function private.loveos_preview_token(text) from public,anon,authenticated;

-- Detect the single installed public invitation-preview RPC by signature.
-- Do not replace its body or guess its output columns.
do $$
declare target oid; candidate_count integer; r record; definition text; cloned text; body text;
begin
  select count(*), min(p.oid::bigint)::oid into candidate_count,target
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prokind='f' and p.pronargs=1 and p.proargtypes[0]='text'::regtype
    and p.proname like '%invitation%' and p.proname<>'accept_couple_invitation';
  if candidate_count<>1 then raise exception 'Expected one invitation preview RPC, found %',candidate_count; end if;
  select p.proname,p.proretset,p.proallargtypes,p.prosecdef,p.prosrc into strict r from pg_proc p where p.oid=target;
  if not r.prosecdef or position('token_hash' in r.prosrc)=0 or position('expires_at' in r.prosrc)=0
     or not has_function_privilege('authenticated',target,'execute')
     or has_function_privilege('anon',target,'execute') then
    raise exception 'Unexpected preview contract: %',r.proname;
  end if;
  definition:=pg_get_functiondef(target);
  cloned:=replace(definition,format('FUNCTION public.%I(',r.proname),'FUNCTION private.loveos_preview_invitation_original(');
  if cloned=definition then raise exception 'Cannot preserve original preview RPC'; end if;
  execute cloned;
  revoke all on function private.loveos_preview_invitation_original(text) from public,anon,authenticated;
  if r.proretset then
    body:='begin return query select * from private.loveos_preview_invitation_original(private.loveos_preview_token($1)); end';
  elsif r.proallargtypes is null then
    body:='begin return private.loveos_preview_invitation_original(private.loveos_preview_token($1)); end';
  else raise exception 'Unsupported preview return contract'; end if;
  execute format('CREATE OR REPLACE FUNCTION public.%I(%s) RETURNS %s LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = %L AS %L',
    r.proname,pg_get_function_arguments(target),pg_get_function_result(target),'',body);
  execute format('REVOKE ALL ON FUNCTION public.%I(text) FROM PUBLIC, anon',r.proname);
  execute format('GRANT EXECUTE ON FUNCTION public.%I(text) TO authenticated',r.proname);
end $$;
notify pgrst,'reload schema';

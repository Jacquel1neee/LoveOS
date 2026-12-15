-- Admission for a non-explicit, adult-only relationship app. Self-attestation, not identity verification.
create table private.loveos_admission_config (
  singleton boolean primary key default true check(singleton),
  gate_active boolean not null default false,
  public_google boolean not null default false,
  check (not public_google or gate_active)
);
insert into private.loveos_admission_config(singleton) values(true);
create table private.loveos_age_declarations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  declared_at timestamptz not null default now(),
  declaration_version integer not null default 1 check(declaration_version=1)
);
alter table private.loveos_admission_config enable row level security;
alter table private.loveos_age_declarations enable row level security;
revoke all on private.loveos_admission_config, private.loveos_age_declarations from public,anon,authenticated;

create function public.loveos_age_declared()
returns boolean language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from private.loveos_age_declarations where user_id=auth.uid() and declaration_version=1);
$$;
create function public.loveos_confirm_age(p_confirmed boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_confirmed is distinct from true or not coalesce(public.is_verified_account(),false) or auth.uid() is null then
    raise exception using errcode='42501',message='adult self-declaration and verified account required';
  end if;
  insert into private.loveos_age_declarations(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  return true;
end;
$$;
create function public.loveos_admission_ok()
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select not gate_active from private.loveos_admission_config where singleton),false)
    or (public.loveos_age_declared() and coalesce(public.is_verified_account(),false));
$$;
revoke all on function public.loveos_age_declared(), public.loveos_confirm_age(boolean), public.loveos_admission_ok() from public,anon,authenticated;
grant execute on function public.loveos_age_declared(), public.loveos_confirm_age(boolean), public.loveos_admission_ok() to authenticated;

-- Preserve the reviewed beta hook, including its original allowlist and validation semantics.
do $$
declare definition text; argname text;
begin
  select p.proargnames[1], pg_get_functiondef(p.oid) into argname, definition
  from pg_proc p where p.oid='public.before_beta_user_created(jsonb)'::regprocedure;
  if argname is null or argname not in ('event','p_event') or definition not like 'CREATE OR REPLACE FUNCTION public.before_beta_user_created(%' then
    raise exception 'Unexpected original signup hook; review before migration';
  end if;
  execute replace(definition,'FUNCTION public.before_beta_user_created(', 'FUNCTION private.loveos_original_signup_hook(');
  execute format($ddl$create or replace function public.before_beta_user_created(%I jsonb)
  returns jsonb language plpgsql security definer set search_path='' as $body$
  begin
    if exists(select 1 from private.loveos_admission_config where singleton and gate_active and public_google)
      and %I->'user'->'app_metadata'->>'provider'='google'
      and coalesce(%I->'user'->>'is_anonymous','false')='false'
      and length(btrim(coalesce(%I->'user'->>'email',''))) between 3 and 320 then
      return '{}'::jsonb;
    end if;
    return private.loveos_original_signup_hook(%I);
  end;
  $body$;$ddl$,argname,argname,argname,argname,argname);
end;
$$;
revoke all on function private.loveos_original_signup_hook(jsonb) from public,anon,authenticated,supabase_auth_admin;
revoke all on function public.before_beta_user_created(jsonb) from public,anon,authenticated;
grant execute on function public.before_beta_user_created(jsonb) to supabase_auth_admin;

-- Defense in depth: restrictive RLS preserves existing policies and covers current public tables.
-- No changes to account deletion RPC authorization or existing verification function.
do $$
declare r record;
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and c.relrowsecurity
  loop
    execute format('create policy loveos_age_admission on public.%I as restrictive for all to authenticated using ((select public.loveos_admission_ok())) with check ((select public.loveos_admission_ok()))',r.relname);
  end loop;
end;
$$;

-- All PostgREST RPCs are gated as well, including SECURITY DEFINER RPCs.
-- Leave the two existing reauthenticated deletion operations accessible before admission.
create function public.loveos_admission_pre_request()
returns void language plpgsql stable security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'authenticated' then return; end if;
  if public.loveos_admission_ok() then return; end if;
  if current_setting('request.method',true)='POST' and current_setting('request.path',true) in
      ('/rpc/loveos_age_declared','/rpc/loveos_confirm_age','/rpc/prepare_account_deletion','/rpc/delete_own_account') then return; end if;
  raise exception using errcode='42501',message='age confirmation required';
end;
$$;
revoke all on function public.loveos_admission_pre_request() from public;
grant execute on function public.loveos_admission_pre_request() to anon,authenticated,service_role;
-- Do not replace another application's pre-request hook.
do $$
begin
  if exists(select 1 from pg_roles r cross join lateral unnest(r.rolconfig) s(setting)
      where r.rolname='authenticator' and s.setting like 'pgrst.db_pre_request=%')
    or exists(select 1 from pg_db_role_setting r cross join lateral unnest(r.setconfig) s(setting)
      where r.setrole in (0,(select oid from pg_roles where rolname='authenticator')) and s.setting like 'pgrst.db_pre_request=%') then
    raise exception 'Existing PostgREST pre-request configuration; do not overwrite';
  end if;
end;
$$;
alter role authenticator set pgrst.db_pre_request='public.loveos_admission_pre_request';
notify pgrst,'reload config';
notify pgrst,'reload schema';

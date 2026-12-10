create table private.beta_signup_allowlist (
  email text primary key check (
    email = lower(btrim(email))
    and char_length(email) between 3 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  ),
  created_at timestamptz not null default now()
);

revoke all on private.beta_signup_allowlist from public, anon, authenticated;

create function public.before_beta_user_created(event jsonb)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  candidate text := lower(btrim(event -> 'user' ->> 'email'));
  provider text := event -> 'user' -> 'app_metadata' ->> 'provider';
begin
  if event -> 'user' ->> 'is_anonymous' = 'true'
      or candidate is null or candidate = ''
      or provider is null or provider not in ('email', 'google')
      or not exists (
        select 1 from private.beta_signup_allowlist where email = candidate
      ) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Registration is restricted to the private beta.'
    ));
  end if;
  return '{}'::jsonb;
end;
$$;

revoke all on function public.before_beta_user_created(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.before_beta_user_created(jsonb)
  to supabase_auth_admin;

create function public.manage_beta_signup_allowlist(candidate_email text, allow_signup boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  candidate text := lower(btrim(candidate_email));
begin
  if candidate is null or char_length(candidate) not between 3 and 254
      or candidate !~ '^[^[:space:]@]+@[^[:space:]@]+$'
      or allow_signup is null then
    raise exception 'invalid allowlist entry';
  end if;
  if allow_signup then
    insert into private.beta_signup_allowlist (email) values (candidate)
      on conflict (email) do nothing;
  else
    delete from private.beta_signup_allowlist where email = candidate;
  end if;
end;
$$;

revoke all on function public.manage_beta_signup_allowlist(text, boolean)
  from public, anon, authenticated;
grant execute on function public.manage_beta_signup_allowlist(text, boolean)
  to service_role;

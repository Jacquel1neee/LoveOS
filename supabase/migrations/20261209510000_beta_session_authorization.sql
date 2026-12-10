create or replace function public.is_verified_account()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
      and coalesce(u.is_anonymous, false) = false
      and (
        session_user = 'postgres'
        or (
          exists (
            select 1 from private.beta_signup_allowlist b
            where b.email = lower(btrim(u.email))
          )
          and exists (
            select 1 from auth.sessions s
            where s.id::text = auth.jwt() ->> 'session_id'
              and s.user_id = u.id
              and (s.not_after is null or s.not_after > clock_timestamp())
          )
        )
      )
  );
$$;

alter function public.create_ai_mediation_request(uuid, text, text, uuid) set schema private;
alter function public.expire_love_inventory() set schema private;
alter function public.expire_love_gift_requests() set schema private;
alter function public.expire_love_agreements() set schema private;
alter function public.expire_love_violation_reports() set schema private;
alter function public.expire_reward_redemptions() set schema private;
alter function public.set_love_gift_monthly_budget(integer) set schema private;

revoke all on function private.create_ai_mediation_request(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function private.expire_love_inventory() from public, anon, authenticated;
revoke all on function private.expire_love_gift_requests() from public, anon, authenticated;
revoke all on function private.expire_love_agreements() from public, anon, authenticated;
revoke all on function private.expire_love_violation_reports() from public, anon, authenticated;
revoke all on function private.expire_reward_redemptions() from public, anon, authenticated;
revoke all on function private.set_love_gift_monthly_budget(integer) from public, anon, authenticated;

create function public.create_ai_mediation_request(
  p_session_id uuid, p_provider text, p_model text, p_idempotency_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.create_ai_mediation_request(p_session_id, p_provider, p_model, p_idempotency_key);
end;
$$;
create function public.expire_love_inventory()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.expire_love_inventory();
end;
$$;
create function public.expire_love_gift_requests()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.expire_love_gift_requests();
end;
$$;
create function public.expire_love_agreements()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.expire_love_agreements();
end;
$$;
create function public.expire_love_violation_reports()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.expire_love_violation_reports();
end;
$$;
create function public.expire_reward_redemptions()
returns integer language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.expire_reward_redemptions();
end;
$$;
create function public.set_love_gift_monthly_budget(p_limit_cents integer)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  perform private.set_love_gift_monthly_budget(p_limit_cents);
end;
$$;

revoke all on function public.create_ai_mediation_request(uuid, text, text, uuid) from public, anon;
revoke all on function public.expire_love_inventory() from public, anon;
revoke all on function public.expire_love_gift_requests() from public, anon;
revoke all on function public.expire_love_agreements() from public, anon;
revoke all on function public.expire_love_violation_reports() from public, anon;
revoke all on function public.expire_reward_redemptions() from public, anon;
revoke all on function public.set_love_gift_monthly_budget(integer) from public, anon;
grant execute on function public.create_ai_mediation_request(uuid, text, text, uuid) to authenticated;
grant execute on function public.expire_love_inventory() to authenticated;
grant execute on function public.expire_love_gift_requests() to authenticated;
grant execute on function public.expire_love_agreements() to authenticated;
grant execute on function public.expire_love_violation_reports() to authenticated;
grant execute on function public.expire_reward_redemptions() to authenticated;
grant execute on function public.set_love_gift_monthly_budget(integer) to authenticated;

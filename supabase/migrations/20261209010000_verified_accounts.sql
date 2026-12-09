-- Authenticated does not necessarily mean email-verified (for example after configuration changes).
create function public.is_verified_account()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and email_confirmed_at is not null
      and coalesce(is_anonymous, false) = false
  );
$$;
revoke all on function public.is_verified_account() from public, anon;
grant execute on function public.is_verified_account() to authenticated;

alter policy "read own profile" on public.profiles
  using (user_id = (select auth.uid()) and (select public.is_verified_account()));
alter policy "create own profile" on public.profiles
  with check (user_id = (select auth.uid()) and (select public.is_verified_account()));
alter policy "update own profile" on public.profiles
  using (user_id = (select auth.uid()) and (select public.is_verified_account()))
  with check (user_id = (select auth.uid()) and (select public.is_verified_account()));
alter policy "active couple members can read their couple" on public.couples
  using (
    status = 'active' and (select public.is_verified_account())
    and (first_user = (select auth.uid()) or second_user = (select auth.uid()))
  );

-- Keep the existing transactional implementations private and put verification at
-- every public entry point, including SECURITY DEFINER functions that bypass RLS.
alter function public.create_couple_invitation() set schema private;
alter function public.accept_couple_invitation(text) set schema private;
alter function public.pending_couple_invitations() set schema private;
alter function public.confirm_couple_invitation(uuid) set schema private;
alter function public.cancel_couple_invitation(uuid) set schema private;
alter function public.unbind_couple() set schema private;
revoke all on function private.create_couple_invitation() from public, anon, authenticated;
revoke all on function private.accept_couple_invitation(text) from public, anon, authenticated;
revoke all on function private.pending_couple_invitations() from public, anon, authenticated;
revoke all on function private.confirm_couple_invitation(uuid) from public, anon, authenticated;
revoke all on function private.cancel_couple_invitation(uuid) from public, anon, authenticated;
revoke all on function private.unbind_couple() from public, anon, authenticated;

create function public.create_couple_invitation()
returns table (invitation_id uuid, invitation_token text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query select * from private.create_couple_invitation();
end;
$$;

create function public.accept_couple_invitation(invitation_token text)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.accept_couple_invitation(invitation_token);
end;
$$;

create function public.pending_couple_invitations()
returns table (id uuid, accepted_by uuid, expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query select * from private.pending_couple_invitations();
end;
$$;

create function public.confirm_couple_invitation(invitation_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return private.confirm_couple_invitation(invitation_id);
end;
$$;

create function public.cancel_couple_invitation(invitation_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  perform private.cancel_couple_invitation(invitation_id);
end;
$$;

create function public.unbind_couple()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  perform private.unbind_couple();
end;
$$;

revoke all on function public.create_couple_invitation() from public, anon;
revoke all on function public.accept_couple_invitation(text) from public, anon;
revoke all on function public.pending_couple_invitations() from public, anon;
revoke all on function public.confirm_couple_invitation(uuid) from public, anon;
revoke all on function public.cancel_couple_invitation(uuid) from public, anon;
revoke all on function public.unbind_couple() from public, anon;
grant execute on function public.create_couple_invitation() to authenticated;
grant execute on function public.accept_couple_invitation(text) to authenticated;
grant execute on function public.pending_couple_invitations() to authenticated;
grant execute on function public.confirm_couple_invitation(uuid) to authenticated;
grant execute on function public.cancel_couple_invitation(uuid) to authenticated;
grant execute on function public.unbind_couple() to authenticated;

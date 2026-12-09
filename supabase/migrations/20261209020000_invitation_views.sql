-- Invitation previews reveal only a display name to a verified holder of the token.
create function public.preview_couple_invitation(invitation_token text)
returns table (status text, creator_name text, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  attempts integer;
  invitation private.invitations%rowtype;
  name text;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  insert into private.invitation_attempts as a (user_id, window_start, attempts)
    values (actor, now(), 1)
    on conflict (user_id) do update set
      window_start = case when a.window_start <= now() - interval '1 hour' then now() else a.window_start end,
      attempts = case when a.window_start <= now() - interval '1 hour' then 1 else a.attempts + 1 end
    returning a.attempts into attempts;
  if attempts > 20 then return query select 'rate_limited'::text, null::text, null::timestamptz; return; end if;
  if not exists (select 1 from public.profiles where user_id = actor) then
    return query select 'profile_required'::text, null::text, null::timestamptz; return;
  end if;
  if exists (select 1 from private.active_members where user_id = actor) then
    return query select 'already_bound'::text, null::text, null::timestamptz; return;
  end if;
  if invitation_token is null or invitation_token !~ '^[0-9a-f]{64}$' then
    return query select 'invalid'::text, null::text, null::timestamptz; return;
  end if;
  select i.* into invitation from private.invitations i
    where i.token_hash = extensions.digest(invitation_token, 'sha256');
  if not found or invitation.creator = actor or invitation.state <> 'pending' then
    return query select 'invalid'::text, null::text, null::timestamptz; return;
  end if;
  if invitation.expires_at <= now() then
    return query select 'expired'::text, null::text, null::timestamptz; return;
  end if;
  select p.display_name into name from public.profiles p where p.user_id = invitation.creator;
  if name is null then
    return query select 'invalid'::text, null::text, null::timestamptz; return;
  end if;
  return query select 'valid'::text, name, invitation.expires_at;
end;
$$;

create function public.my_couple_invitations()
returns table (id uuid, role text, state text, partner_name text, expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query
    select i.id,
      case when i.creator = auth.uid() then 'creator' else 'recipient' end,
      case when i.expires_at <= now() then 'expired' else i.state end,
      p.display_name, i.expires_at
    from private.invitations i
    left join public.profiles p on p.user_id =
      case when i.creator = auth.uid() then i.accepted_by else i.creator end
    where (i.creator = auth.uid() or i.accepted_by = auth.uid())
      and i.state in ('pending', 'accepted')
    order by i.created_at desc;
end;
$$;

create function public.reject_couple_invitation(invitation_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  update private.invitations set state = 'cancelled'
    where id = invitation_id and accepted_by = auth.uid() and state = 'accepted';
  if not found then raise exception 'invitation cannot be rejected'; end if;
end;
$$;

create function public.my_couple()
returns table (id uuid, partner_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query
    select c.id, p.display_name, c.created_at
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    left join public.profiles p on p.user_id =
      case when c.first_user = auth.uid() then c.second_user else c.first_user end
    where m.user_id = auth.uid();
end;
$$;

-- A display name is needed so both participants can identify whom they approve.
create or replace function public.create_couple_invitation()
returns table (invitation_id uuid, invitation_token text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'profile required';
  end if;
  return query select * from private.create_couple_invitation();
end;
$$;

create or replace function public.accept_couple_invitation(invitation_token text)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then
    raise exception 'profile required';
  end if;
  return private.accept_couple_invitation(invitation_token);
end;
$$;

revoke all on function public.preview_couple_invitation(text) from public, anon;
revoke all on function public.my_couple_invitations() from public, anon;
revoke all on function public.reject_couple_invitation(uuid) from public, anon;
revoke all on function public.my_couple() from public, anon;
grant execute on function public.preview_couple_invitation(text) to authenticated;
grant execute on function public.my_couple_invitations() to authenticated;
grant execute on function public.reject_couple_invitation(uuid) to authenticated;
grant execute on function public.my_couple() to authenticated;

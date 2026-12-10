create or replace function private.accept_couple_invitation(invitation_token text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  invitation private.invitations%rowtype;
  attempts integer;
begin
  if actor is null then raise exception 'authentication required'; end if;

  insert into private.invitation_attempts as a (user_id, window_start, attempts)
    values (actor, now(), 1)
    on conflict (user_id) do update set
      window_start = case when a.window_start <= now() - interval '1 hour' then now() else a.window_start end,
      attempts = case when a.window_start <= now() - interval '1 hour' then 1 else a.attempts + 1 end
    returning a.attempts into attempts;
  if attempts > 20 then return 'rate_limited'; end if;
  if invitation_token is null or invitation_token !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text, 0)
  );

  select * into invitation
  from private.invitations
  where token_hash = extensions.digest(invitation_token, 'sha256')
  for update;
  if not found or invitation.state <> 'pending' or invitation.expires_at <= now()
      or invitation.creator = actor then
    return 'invalid';
  end if;
  if exists (select 1 from private.active_members where user_id = actor) then
    return 'already_bound';
  end if;
  update private.invitations
  set accepted_by = actor, state = 'accepted'
  where id = invitation.id;
  return 'accepted';
end;
$$;

create or replace function private.cancel_couple_invitation(invitation_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(auth.uid()::text, 0)
  );

  update private.invitations set state = 'cancelled'
  where id = invitation_id
    and creator = auth.uid()
    and state in ('pending', 'accepted');
  if not found then raise exception 'invitation cannot be cancelled'; end if;
end;
$$;

create or replace function private.confirm_couple_invitation(invitation_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  invitation private.invitations%rowtype;
  new_couple_id uuid;
  first_user uuid;
  second_user uuid;
begin
  if actor is null then raise exception 'authentication required'; end if;

  select * into invitation
  from private.invitations
  where id = invitation_id;
  if not found or invitation.creator <> actor or invitation.state <> 'accepted'
      or invitation.accepted_by is null or invitation.expires_at <= now() then
    raise exception 'invitation cannot be confirmed';
  end if;

  first_user := least(actor, invitation.accepted_by);
  second_user := greatest(actor, invitation.accepted_by);

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(first_user::text, 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(second_user::text, 0)
  );

  select * into invitation
  from private.invitations
  where id = invitation_id
  for update;
  if not found or invitation.creator <> actor or invitation.state <> 'accepted'
      or invitation.accepted_by is null or invitation.expires_at <= now() then
    raise exception 'invitation cannot be confirmed';
  end if;

  if exists (
    select 1
    from private.active_members
    where user_id in (actor, invitation.accepted_by)
  ) then
    raise exception 'a participant is already in an active couple';
  end if;

  insert into public.couples (first_user, second_user)
  values (first_user, second_user)
  returning id into new_couple_id;

  insert into private.active_members (user_id, couple_id)
  values (actor, new_couple_id), (invitation.accepted_by, new_couple_id);

  update private.invitations
  set state = 'confirmed'
  where id = invitation.id;

  update private.invitations
  set state = 'cancelled'
  where id <> invitation.id
    and state in ('pending', 'accepted')
    and (
      creator in (actor, invitation.accepted_by)
      or accepted_by in (actor, invitation.accepted_by)
    );

  return new_couple_id;
end;
$$;

create or replace function private.unbind_couple()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  current_couple public.couples%rowtype;
begin
  if actor is null then raise exception 'authentication required'; end if;

  select c.*
  into current_couple
  from public.couples c
  join private.active_members m on m.couple_id = c.id
  where m.user_id = actor
    and c.status = 'active';
  if not found then raise exception 'no active couple'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(least(current_couple.first_user::text, current_couple.second_user::text), 0)
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(greatest(current_couple.first_user::text, current_couple.second_user::text), 0)
  );

  select c.*
  into current_couple
  from public.couples c
  join private.active_members m on m.couple_id = c.id
  where m.user_id = actor
    and c.status = 'active'
  for update of c;
  if not found then raise exception 'no active couple'; end if;

  update public.couples
  set status = 'unbound', unbound_at = now()
  where id = current_couple.id;

  update private.couple_mode_proposals
  set state = 'cancelled', decided_at = now()
  where couple_id = current_couple.id and state = 'pending';

  update private.couple_resume_proposals
  set state = 'cancelled', decided_at = now()
  where couple_id = current_couple.id and state = 'pending';

  delete from private.active_members
  where couple_id = current_couple.id;

  update private.invitations
  set state = 'cancelled'
  where state in ('pending', 'accepted')
    and (
      creator in (current_couple.first_user, current_couple.second_user)
      or accepted_by in (current_couple.first_user, current_couple.second_user)
    );
end;
$$;

revoke all on function private.accept_couple_invitation(text)
  from public, anon, authenticated;
revoke all on function private.cancel_couple_invitation(uuid)
  from public, anon, authenticated;
revoke all on function private.confirm_couple_invitation(uuid)
  from public, anon, authenticated;
revoke all on function private.unbind_couple()
  from public, anon, authenticated;

create unique index couples_active_pair_unique
  on public.couples (
    least(first_user::text, second_user::text),
    greatest(first_user::text, second_user::text)
  )
  where status = 'active';

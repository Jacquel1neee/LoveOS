create table private.partner_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

revoke all on private.partner_blocks from public, anon, authenticated;

create function private.partner_pair_blocked(first_id uuid, second_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.partner_blocks b
    where (b.blocker_id = first_id and b.blocked_id = second_id)
       or (b.blocker_id = second_id and b.blocked_id = first_id)
  );
$$;
revoke all on function private.partner_pair_blocked(uuid, uuid) from public, anon, authenticated;

create function public.block_current_partner(expected_partner_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  current_couple public.couples%rowtype;
  partner uuid;
  partner_name text;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.* into current_couple from public.couples c
    join private.active_members m on m.couple_id = c.id
    where m.user_id = actor and c.status = 'active';
  if not found then raise exception 'active partner required'; end if;
  partner := case when current_couple.first_user = actor
    then current_couple.second_user else current_couple.first_user end;
  if partner is distinct from expected_partner_id then raise exception 'active partner changed'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(least(actor::text, partner::text), 0));
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(greatest(actor::text, partner::text), 0));
  if not exists (
    select 1 from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor and c.id = current_couple.id
  ) then raise exception 'active partner changed'; end if;

  select p.display_name into partner_name from public.profiles p where p.user_id = partner;
  perform private.unbind_couple();
  insert into private.partner_blocks (blocker_id, blocked_id, display_name)
  values (actor, partner, coalesce(partner_name, ''))
  on conflict (blocker_id, blocked_id) do nothing;
end;
$$;

create function public.my_partner_blocks()
returns table (blocked_id uuid, display_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query select b.blocked_id, b.display_name, b.created_at
    from private.partner_blocks b where b.blocker_id = auth.uid()
    order by b.created_at desc;
end;
$$;

create function public.unblock_partner(partner_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  delete from private.partner_blocks b
    where b.blocker_id = auth.uid() and b.blocked_id = partner_id;
  if not found then raise exception 'block not found'; end if;
end;
$$;

revoke all on function public.block_current_partner(uuid) from public, anon;
revoke all on function public.my_partner_blocks() from public, anon;
revoke all on function public.unblock_partner(uuid) from public, anon;
grant execute on function public.block_current_partner(uuid) to authenticated;
grant execute on function public.my_partner_blocks() to authenticated;
grant execute on function public.unblock_partner(uuid) to authenticated;

create function private.reject_blocked_couple()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if private.partner_pair_blocked(new.first_user, new.second_user) then
    raise exception 'invitation cannot be confirmed';
  end if;
  return new;
end;
$$;
revoke all on function private.reject_blocked_couple() from public, anon, authenticated;
create trigger reject_blocked_couple before insert on public.couples
for each row execute function private.reject_blocked_couple();

create or replace function private.accept_couple_invitation(invitation_token text)
returns text language plpgsql security definer set search_path = ''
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

  select * into invitation from private.invitations
  where token_hash = extensions.digest(invitation_token, 'sha256');
  if not found or invitation.state <> 'pending' or invitation.expires_at <= now()
      or invitation.creator = actor then return 'invalid'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(least(actor::text, invitation.creator::text), 0));
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(greatest(actor::text, invitation.creator::text), 0));

  select * into invitation from private.invitations
  where token_hash = extensions.digest(invitation_token, 'sha256') for update;
  if not found or invitation.state <> 'pending' or invitation.expires_at <= now()
      or invitation.creator = actor
      or private.partner_pair_blocked(actor, invitation.creator) then return 'invalid'; end if;
  if exists (select 1 from private.active_members where user_id = actor) then
    return 'already_bound';
  end if;
  update private.invitations set accepted_by = actor, state = 'accepted'
  where id = invitation.id;
  return 'accepted';
end;
$$;

create or replace function public.preview_couple_invitation(invitation_token text)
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
  if not found or invitation.creator = actor or invitation.state <> 'pending'
      or private.partner_pair_blocked(actor, invitation.creator) then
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

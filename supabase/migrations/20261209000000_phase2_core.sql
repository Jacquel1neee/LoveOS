-- Phase 2 backend foundation. Do not expose UI until integration and security tests pass.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
create policy "read own profile" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "create own profile" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  first_user uuid not null references auth.users(id) on delete cascade,
  second_user uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'unbound')),
  created_at timestamptz not null default now(),
  unbound_at timestamptz,
  check (first_user <> second_user)
);

create table private.active_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade
);

create table private.invitations (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null references auth.users(id) on delete cascade,
  accepted_by uuid references auth.users(id) on delete cascade,
  token_hash bytea not null unique,
  state text not null default 'pending' check (state in ('pending', 'accepted', 'confirmed', 'cancelled')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (creator <> accepted_by)
);

create table private.invitation_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check (attempts >= 0)
);

revoke all on all tables in schema private from public, anon, authenticated;
alter table public.couples enable row level security;
revoke all on public.couples from public, anon, authenticated;
grant select on public.couples to authenticated;
create policy "active couple members can read their couple" on public.couples
  for select to authenticated
  using (status = 'active' and (first_user = (select auth.uid()) or second_user = (select auth.uid())));

create function public.create_couple_invitation()
returns table (invitation_id uuid, invitation_token text)
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  token text;
  new_invitation_id uuid;
begin
  if actor is null then raise exception 'authentication required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 0));
  if exists (select 1 from private.active_members where user_id = actor) then
    raise exception 'already in an active couple';
  end if;
  update private.invitations set state = 'cancelled'
    where creator = actor and state in ('pending', 'accepted');
  token := pg_catalog.encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.invitations (creator, token_hash, expires_at)
    values (actor, extensions.digest(token, 'sha256'), now() + interval '24 hours')
    returning id into new_invitation_id;
  return query select new_invitation_id, token;
end;
$$;

-- Invalid attempts return a status rather than raising so the rate-limit counter commits.
create function public.accept_couple_invitation(invitation_token text)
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
  select * into invitation from private.invitations
    where token_hash = extensions.digest(invitation_token, 'sha256')
    for update;
  if not found or invitation.state <> 'pending' or invitation.expires_at <= now()
      or invitation.creator = actor then
    return 'invalid';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 0));
  if exists (select 1 from private.active_members where user_id = actor) then
    return 'already_bound';
  end if;
  update private.invitations set accepted_by = actor, state = 'accepted'
    where id = invitation.id;
  return 'accepted';
end;
$$;

create function public.pending_couple_invitations()
returns table (id uuid, accepted_by uuid, expires_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.accepted_by, i.expires_at
  from private.invitations i
  where i.creator = auth.uid() and i.state = 'accepted' and i.expires_at > now();
$$;

create function public.confirm_couple_invitation(invitation_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  invitation private.invitations%rowtype;
  new_couple_id uuid;
begin
  if actor is null then raise exception 'authentication required'; end if;
  select * into invitation from private.invitations where id = invitation_id for update;
  if not found or invitation.creator <> actor or invitation.state <> 'accepted'
      or invitation.expires_at <= now() then
    raise exception 'invitation cannot be confirmed';
  end if;
  -- Stable ordering ensures concurrent confirmations cannot deadlock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(actor::text, invitation.accepted_by::text), 0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(greatest(actor::text, invitation.accepted_by::text), 0));
  if exists (select 1 from private.active_members where user_id in (actor, invitation.accepted_by)) then
    raise exception 'a participant is already in an active couple';
  end if;
  insert into public.couples (first_user, second_user)
    values (actor, invitation.accepted_by) returning id into new_couple_id;
  insert into private.active_members (user_id, couple_id)
    values (actor, new_couple_id), (invitation.accepted_by, new_couple_id);
  update private.invitations set state = 'confirmed' where id = invitation.id;
  update private.invitations set state = 'cancelled'
    where id <> invitation.id and state in ('pending', 'accepted')
      and (creator in (actor, invitation.accepted_by) or accepted_by in (actor, invitation.accepted_by));
  return new_couple_id;
end;
$$;

create function public.cancel_couple_invitation(invitation_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  update private.invitations set state = 'cancelled'
    where id = invitation_id and creator = auth.uid() and state in ('pending', 'accepted');
  if not found then raise exception 'invitation cannot be cancelled'; end if;
end;
$$;

create function public.unbind_couple()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  current_couple public.couples%rowtype;
begin
  if actor is null then raise exception 'authentication required'; end if;
  select c.* into current_couple from public.couples c
    join private.active_members m on m.couple_id = c.id
    where m.user_id = actor for update of c;
  if not found then raise exception 'no active couple'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(current_couple.first_user::text, current_couple.second_user::text), 0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(greatest(current_couple.first_user::text, current_couple.second_user::text), 0));
  update public.couples set status = 'unbound', unbound_at = now() where id = current_couple.id;
  delete from private.active_members where couple_id = current_couple.id;
  update private.invitations set state = 'cancelled' where state in ('pending', 'accepted')
    and (creator in (current_couple.first_user, current_couple.second_user)
      or accepted_by in (current_couple.first_user, current_couple.second_user));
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

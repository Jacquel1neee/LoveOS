create table private.account_deletion_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '5 minutes')
);
revoke all on private.account_deletion_challenges from public, anon, authenticated;

create function public.prepare_account_deletion()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  challenge uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('delete-account:' || actor::text, 0)
  );
  delete from private.account_deletion_challenges where user_id = actor;
  insert into private.account_deletion_challenges (user_id)
  values (actor) returning id into challenge;
  return challenge;
end;
$$;

create function public.delete_own_account(challenge_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  challenge private.account_deletion_challenges%rowtype;
  actor_email text;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('delete-account:' || actor::text, 0)
  );
  select * into challenge from private.account_deletion_challenges c
  where c.id = challenge_id and c.user_id = actor for update;
  if not found or challenge.expires_at <= clock_timestamp() then
    raise exception 'deletion challenge unavailable';
  end if;
  if not exists (
    select 1 from auth.sessions s
    where s.id::text = auth.jwt() ->> 'session_id'
      and s.user_id = actor
      and s.created_at > challenge.created_at
      and s.created_at <= clock_timestamp()
      and (s.not_after is null or s.not_after > clock_timestamp())
  ) then raise exception 'reauthentication required'; end if;

  select u.email into actor_email from auth.users u where u.id = actor;
  if exists (select 1 from private.active_members m where m.user_id = actor) then
    perform private.unbind_couple();
  else
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(actor::text, 0)
    );
    if exists (select 1 from private.active_members m where m.user_id = actor) then
      raise exception 'account state changed; retry deletion';
    end if;
  end if;
  delete from public.couples where first_user = actor or second_user = actor;
  delete from private.beta_signup_allowlist where email = lower(btrim(actor_email));
  delete from auth.users where id = actor;
  if not found then raise exception 'account unavailable'; end if;
end;
$$;

revoke all on function public.prepare_account_deletion() from public, anon;
revoke all on function public.delete_own_account(uuid) from public, anon;
grant execute on function public.prepare_account_deletion() to authenticated;
grant execute on function public.delete_own_account(uuid) to authenticated;

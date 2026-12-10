create table public.love_gift_requests (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  requester_user_id uuid not null references auth.users(id) on delete cascade,
  payer_user_id uuid not null references auth.users(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  amount_cents integer not null check (amount_cents between 100 and 500000),
  currency text not null default 'MYR' check (currency = 'MYR'),
  purpose text not null check (char_length(btrim(purpose)) between 1 and 120),
  message text not null default '' check (char_length(message) <= 1000),
  state text not null check (state in (
    'requested', 'accepted', 'sender_marked_paid',
    'recipient_acknowledged', 'rejected', 'cancelled',
    'expired', 'disputed'
  )),
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  sender_marked_paid_at timestamptz,
  recipient_acknowledged_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  expired_at timestamptz,
  disputed_at timestamptz,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  check (requester_user_id <> recipient_user_id),
  check (payer_user_id = requester_user_id or payer_user_id = recipient_user_id),
  unique (requester_user_id, idempotency_key)
);

create index love_gift_requests_couple_state
  on public.love_gift_requests(couple_id, state, requested_at desc);

alter table public.love_gift_requests enable row level security;
revoke all on public.love_gift_requests from public, anon, authenticated;
grant select on public.love_gift_requests to authenticated;

create policy love_gift_request_read on public.love_gift_requests
  for select to authenticated
  using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create function private.touch_love_gift_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger love_gift_requests_touch_updated_at
before update on public.love_gift_requests
for each row execute function private.touch_love_gift_updated_at();

revoke all on function private.touch_love_gift_updated_at()
  from public, anon, authenticated;

create function private.lock_love_gift_couple()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
begin
  if not public.is_verified_account() then
    raise exception 'verified account required';
  end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor
  for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  return couple;
end;
$$;

revoke all on function private.lock_love_gift_couple()
  from public, anon, authenticated;

create function public.create_love_gift_request(
  p_payer_user_id uuid,
  p_recipient_user_id uuid,
  p_amount_cents integer,
  p_purpose text,
  p_message text,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  existing public.love_gift_requests%rowtype;
  partner uuid;
  result uuid := gen_random_uuid();
begin
  if p_idempotency_key is null
     or p_amount_cents not between 100 and 500000
     or char_length(btrim(coalesce(p_purpose, ''))) not between 1 and 120
     or char_length(coalesce(p_message, '')) > 1000
     or p_payer_user_id is null
     or p_recipient_user_id is null
     or p_payer_user_id = p_recipient_user_id then
    raise exception 'invalid love gift request';
  end if;

  couple := private.lock_love_gift_couple();
  select case when c.first_user = actor then c.second_user else c.first_user end
    into partner
  from public.couples c
  where c.id = couple;
  if p_recipient_user_id <> partner then
    raise exception 'invalid love gift recipient';
  end if;
  if p_payer_user_id not in (actor, partner) then
    raise exception 'invalid love gift payer';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || p_idempotency_key::text, 0)
  );
  select * into existing
  from public.love_gift_requests r
  where r.requester_user_id = actor
    and r.idempotency_key = p_idempotency_key;
  if found then
    if existing.couple_id <> couple
       or existing.payer_user_id <> p_payer_user_id
       or existing.recipient_user_id <> p_recipient_user_id
       or existing.amount_cents <> p_amount_cents
       or existing.purpose <> btrim(p_purpose)
       or existing.message <> coalesce(p_message, '') then
      raise exception 'idempotency key already used for a different request';
    end if;
    return existing.id;
  end if;

  insert into public.love_gift_requests (
    id, couple_id, requester_user_id, payer_user_id, recipient_user_id,
    idempotency_key, amount_cents, currency, purpose, message,
    state, expires_at
  ) values (
    result, couple, actor, p_payer_user_id, p_recipient_user_id,
    p_idempotency_key, p_amount_cents, 'MYR', btrim(p_purpose),
    coalesce(p_message, ''), 'requested', now() + interval '30 days'
  );
  return result;
end;
$$;

create function public.accept_love_gift_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or gift.recipient_user_id <> actor
     or gift.state <> 'requested'
     or gift.expires_at <= now() then
    raise exception 'gift request cannot be accepted';
  end if;
  update public.love_gift_requests
  set state = 'accepted', accepted_at = now()
  where id = gift.id;
end;
$$;

create function public.reject_love_gift_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or gift.recipient_user_id <> actor
     or gift.state not in ('requested', 'accepted') then
    raise exception 'gift request cannot be rejected';
  end if;
  update public.love_gift_requests
  set state = 'rejected', rejected_at = now()
  where id = gift.id;
end;
$$;

create function public.cancel_love_gift_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or gift.requester_user_id <> actor
     or gift.state not in ('requested', 'accepted') then
    raise exception 'gift request cannot be cancelled';
  end if;
  update public.love_gift_requests
  set state = 'cancelled', cancelled_at = now()
  where id = gift.id;
end;
$$;

create function public.mark_love_gift_paid(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or gift.payer_user_id <> actor
     or gift.state <> 'accepted'
     or gift.expires_at <= now() then
    raise exception 'gift cannot be marked paid';
  end if;
  update public.love_gift_requests
  set state = 'sender_marked_paid', sender_marked_paid_at = now()
  where id = gift.id;
end;
$$;

create function public.acknowledge_love_gift(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or gift.recipient_user_id <> actor
     or gift.state <> 'sender_marked_paid'
     or gift.expires_at <= now() then
    raise exception 'gift cannot be acknowledged';
  end if;
  update public.love_gift_requests
  set state = 'recipient_acknowledged', recipient_acknowledged_at = now()
  where id = gift.id;
end;
$$;

create function public.dispute_love_gift(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); gift public.love_gift_requests%rowtype;
begin
  select * into gift
  from public.love_gift_requests g
  where g.id = p_request_id
  for update;
  if not found
     or gift.couple_id not in (select id from public.my_couple())
     or actor not in (gift.requester_user_id, gift.payer_user_id, gift.recipient_user_id)
     or gift.state not in ('accepted', 'sender_marked_paid', 'recipient_acknowledged') then
    raise exception 'gift cannot be disputed';
  end if;
  update public.love_gift_requests
  set state = 'disputed', disputed_at = now()
  where id = gift.id;
end;
$$;

create function public.expire_love_gift_requests()
returns integer language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; gift record; count integer := 0;
begin
  select m.couple_id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor;
  if couple is null then raise exception 'active couple required'; end if;
  for gift in
    select g.id
    from public.love_gift_requests g
    where g.couple_id = couple
      and g.state in ('requested', 'accepted', 'sender_marked_paid')
      and g.expires_at <= now()
    for update
  loop
    update public.love_gift_requests
    set state = 'expired', expired_at = now()
    where id = gift.id;
    count := count + 1;
  end loop;
  return count;
end;
$$;

revoke all on function public.create_love_gift_request(uuid, uuid, integer, text, text, uuid) from public, anon;
revoke all on function public.accept_love_gift_request(uuid) from public, anon;
revoke all on function public.reject_love_gift_request(uuid) from public, anon;
revoke all on function public.cancel_love_gift_request(uuid) from public, anon;
revoke all on function public.mark_love_gift_paid(uuid) from public, anon;
revoke all on function public.acknowledge_love_gift(uuid) from public, anon;
revoke all on function public.dispute_love_gift(uuid) from public, anon;
revoke all on function public.expire_love_gift_requests() from public, anon;

grant execute on function public.create_love_gift_request(uuid, uuid, integer, text, text, uuid) to authenticated;
grant execute on function public.accept_love_gift_request(uuid) to authenticated;
grant execute on function public.reject_love_gift_request(uuid) to authenticated;
grant execute on function public.cancel_love_gift_request(uuid) to authenticated;
grant execute on function public.mark_love_gift_paid(uuid) to authenticated;
grant execute on function public.acknowledge_love_gift(uuid) to authenticated;
grant execute on function public.dispute_love_gift(uuid) to authenticated;
grant execute on function public.expire_love_gift_requests() to authenticated;

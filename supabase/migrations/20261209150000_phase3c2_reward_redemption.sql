alter table public.couple_rewards
  add column if not exists stock_reserved integer not null default 0
  check (stock_reserved >= 0);

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_amount_check;

alter table public.wallet_transactions
  add constraint wallet_transactions_transaction_type_check check (transaction_type in (
    'mission_reward', 'mission_bonus',
    'gift_sent', 'gift_received',
    'shared_contribution_out', 'shared_contribution_in',
    'reward_reservation', 'reward_settlement', 'reward_refund'
  ));

alter table public.wallet_transactions
  add constraint wallet_transactions_amount_check check (
    (transaction_type in (
      'mission_reward', 'mission_bonus', 'gift_received',
      'shared_contribution_in', 'reward_refund'
    ) and amount > 0)
    or (transaction_type in (
      'gift_sent', 'shared_contribution_out', 'reward_settlement'
    ) and amount < 0)
    or (transaction_type = 'reward_reservation' and amount = 0)
  );

create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  reward_id uuid not null references public.couple_rewards(id) on delete restrict,
  requester_user_id uuid not null references auth.users(id) on delete cascade,
  responsible_user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  state text not null check (state in (
    'requested', 'accepted', 'fulfillment_submitted', 'fulfilled',
    'rejected', 'cancelled', 'expired', 'refunded', 'disputed'
  )),
  snapshot_name text not null check (char_length(snapshot_name) between 1 and 80),
  snapshot_description text not null check (char_length(snapshot_description) <= 1000),
  snapshot_price_lc integer not null check (snapshot_price_lc between 1 and 1000000),
  snapshot_responsible_user_id uuid not null references auth.users(id) on delete restrict,
  snapshot_redemption_instructions text not null check (
    char_length(snapshot_redemption_instructions) <= 2000
  ),
  snapshot_consent_requirements text not null check (
    char_length(snapshot_consent_requirements) <= 1000
  ),
  fulfillment_notes text not null default '' check (char_length(fulfillment_notes) <= 2000),
  settlement_group_id uuid,
  refund_group_id uuid,
  requested_at timestamptz not null default now(),
  accepted_at timestamptz,
  fulfillment_submitted_at timestamptz,
  fulfilled_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  expired_at timestamptz,
  refunded_at timestamptz,
  disputed_at timestamptz,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  check (requester_user_id <> responsible_user_id or responsible_user_id = snapshot_responsible_user_id),
  unique (requester_user_id, idempotency_key)
);

create unique index reward_redemption_settlement_unique
  on public.reward_redemptions(id)
  where state = 'fulfilled';

create index reward_redemptions_couple_state
  on public.reward_redemptions(couple_id, state, requested_at desc);

alter table public.reward_redemptions enable row level security;
revoke all on public.reward_redemptions from public, anon, authenticated;
grant select on public.reward_redemptions to authenticated;

create policy reward_redemption_read on public.reward_redemptions
  for select to authenticated
  using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create function private.touch_reward_redemption_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger reward_redemptions_touch_updated_at
before update on public.reward_redemptions
for each row execute function private.touch_reward_redemption_updated_at();

create function private.lock_redemption_couple(p_action text)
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
  if p_action = 'redeem' then
    if not public.can_perform_couple_action('reward.redeem') then
      raise exception 'reward operation is not permitted';
    end if;
  elsif p_action = 'cancel' then
    if not public.can_perform_couple_action('reward.redeem')
       and not public.can_perform_couple_action('mission.cancel') then
      raise exception 'reward operation is not permitted';
    end if;
  end if;
  return couple;
end;
$$;

revoke all on function private.lock_redemption_couple(text)
  from public, anon, authenticated;

create function public.redeem_couple_reward(
  p_reward_id uuid,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  reward public.couple_rewards%rowtype;
  wallet public.wallets%rowtype;
  existing public.reward_redemptions%rowtype;
  result uuid := gen_random_uuid();
  price integer;
begin
  if p_idempotency_key is null then raise exception 'invalid redemption request'; end if;

  couple := private.lock_redemption_couple('redeem');

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || p_idempotency_key::text, 0)
  );

  select * into existing
  from public.reward_redemptions r
  where r.requester_user_id = actor
    and r.idempotency_key = p_idempotency_key;
  if found then
    if existing.couple_id <> couple or existing.reward_id <> p_reward_id then
      raise exception 'idempotency key already used for a different request';
    end if;
    return existing.id;
  end if;

  select * into reward
  from public.couple_rewards r
  where r.id = p_reward_id
    and r.couple_id = couple
    and r.archived_at is null
  for update;
  if not found then raise exception 'reward unavailable'; end if;
  if not reward.is_enabled then raise exception 'reward is disabled'; end if;
  if reward.starts_on is not null and reward.starts_on > current_date then
    raise exception 'reward is not yet available';
  end if;
  if reward.expires_on is not null and reward.expires_on < current_date then
    raise exception 'reward expired';
  end if;
  if not reward.unlimited_stock
     and (reward.stock_quantity is null or reward.stock_quantity <= 0) then
    raise exception 'insufficient reward stock';
  end if;

  price := reward.price_lc;
  select * into wallet
  from public.wallets w
  where w.couple_id = couple
    and w.owner_user_id = actor
    and w.wallet_type = 'personal'
  for update;
  if not found then raise exception 'wallet not found'; end if;
  if wallet.available_balance < price then raise exception 'insufficient funds'; end if;
  if wallet.available_balance::bigint - price < 0
     or wallet.reserved_balance::bigint + price > 1000000000
     or wallet.available_balance::bigint + wallet.reserved_balance + 0 > 1000000000 then
    raise exception 'wallet balance limit exceeded';
  end if;

  update public.wallets
  set available_balance = available_balance - price,
      reserved_balance = reserved_balance + price
  where id = wallet.id;

  if not reward.unlimited_stock then
    update public.couple_rewards
    set stock_quantity = stock_quantity - 1,
        stock_reserved = stock_reserved + 1
    where id = reward.id;
  end if;

  insert into public.reward_redemptions (
    id, couple_id, reward_id, requester_user_id, responsible_user_id,
    idempotency_key, state, snapshot_name, snapshot_description,
    snapshot_price_lc, snapshot_responsible_user_id,
    snapshot_redemption_instructions, snapshot_consent_requirements,
    expires_at
  ) values (
    result, couple, reward.id, actor, reward.responsible_user_id,
    p_idempotency_key, 'requested', reward.name, reward.description,
    reward.price_lc, reward.responsible_user_id,
    reward.redemption_instructions, reward.consent_requirements,
    now() + interval '24 hours'
  );

  insert into public.wallet_transactions (
    wallet_id, couple_id, transaction_type, amount,
    related_record_id, source_type, source_id, actor_id,
    idempotency_key, group_id
  ) values (
    wallet.id, couple, 'reward_reservation', 0,
    result, 'reward_reservation', result, actor,
    p_idempotency_key, result
  );

  return result;
end;
$$;

create function private.release_reward_reservation(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  redemption public.reward_redemptions%rowtype;
  reward public.couple_rewards%rowtype;
  wallet public.wallets%rowtype;
  refund_group uuid := gen_random_uuid();
begin
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found then raise exception 'redemption unavailable'; end if;
  if redemption.state not in ('requested', 'accepted', 'fulfillment_submitted') then
    raise exception 'redemption reservation cannot be released';
  end if;

  select * into reward
  from public.couple_rewards r
  where r.id = redemption.reward_id
    and r.couple_id = redemption.couple_id
  for update;
  if not found then raise exception 'reward unavailable'; end if;

  select * into wallet
  from public.wallets w
  where w.couple_id = redemption.couple_id
    and w.owner_user_id = redemption.requester_user_id
    and w.wallet_type = 'personal'
  for update;
  if not found or wallet.reserved_balance < redemption.snapshot_price_lc then
    raise exception 'redemption reservation reconciliation failed';
  end if;

  update public.wallets
  set available_balance = available_balance + redemption.snapshot_price_lc,
      reserved_balance = reserved_balance - redemption.snapshot_price_lc
  where id = wallet.id;

  if not reward.unlimited_stock then
    if reward.stock_reserved <= 0 then
      raise exception 'reward stock reservation reconciliation failed';
    end if;
    update public.couple_rewards
    set stock_quantity = stock_quantity + 1,
        stock_reserved = stock_reserved - 1
    where id = reward.id;
  end if;

  insert into public.wallet_transactions (
    wallet_id, couple_id, transaction_type, amount,
    related_record_id, source_type, source_id, actor_id,
    idempotency_key, group_id
  ) values (
    wallet.id, redemption.couple_id, 'reward_refund',
    redemption.snapshot_price_lc, redemption.id,
    'reward_refund', redemption.id, auth.uid(),
    null, refund_group
  );
end;
$$;

revoke all on function private.release_reward_reservation(uuid)
  from public, anon, authenticated;

create function public.accept_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
begin
  if not public.can_perform_couple_action('reward.redeem') then
    raise exception 'reward operation is not permitted';
  end if;
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or redemption.couple_id not in (select id from public.my_couple())
     or redemption.responsible_user_id <> actor
     or redemption.state <> 'requested'
     or redemption.expires_at <= now() then
    raise exception 'redemption cannot be accepted';
  end if;
  update public.reward_redemptions
  set state = 'accepted', accepted_at = now()
  where id = redemption.id;
end;
$$;

create function public.reject_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
begin
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or redemption.responsible_user_id <> actor
     or redemption.state not in ('requested', 'accepted')
     or redemption.couple_id not in (select id from public.my_couple()) then
    raise exception 'redemption cannot be rejected';
  end if;
  perform private.release_reward_reservation(redemption.id);
  update public.reward_redemptions
  set state = 'rejected', rejected_at = now()
  where id = redemption.id;
end;
$$;

create function public.cancel_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
begin
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or redemption.requester_user_id <> actor
     or redemption.state not in ('requested', 'accepted', 'fulfillment_submitted')
     or redemption.couple_id not in (select id from public.my_couple()) then
    raise exception 'redemption cannot be cancelled';
  end if;
  perform private.release_reward_reservation(redemption.id);
  update public.reward_redemptions
  set state = 'cancelled', cancelled_at = now()
  where id = redemption.id;
end;
$$;

create function public.submit_reward_fulfillment(
  p_redemption_id uuid,
  p_notes text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
begin
  if p_notes is null or char_length(p_notes) > 2000 then
    raise exception 'invalid fulfillment notes';
  end if;
  if not public.can_perform_couple_action('reward.redeem') then
    raise exception 'reward operation is not permitted';
  end if;
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or redemption.couple_id not in (select id from public.my_couple())
     or redemption.responsible_user_id <> actor
     or redemption.state <> 'accepted'
     or redemption.expires_at <= now() then
    raise exception 'fulfillment cannot be submitted';
  end if;
  update public.reward_redemptions
  set state = 'fulfillment_submitted',
      fulfillment_notes = btrim(p_notes),
      fulfillment_submitted_at = now()
  where id = redemption.id;
end;
$$;

create function public.confirm_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
  reward public.couple_rewards%rowtype;
  wallet public.wallets%rowtype;
  settlement_group uuid := gen_random_uuid();
begin
  if not public.can_perform_couple_action('reward.redeem') then
    raise exception 'reward operation is not permitted';
  end if;
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or redemption.couple_id not in (select id from public.my_couple())
     or redemption.requester_user_id <> actor
     or redemption.state <> 'fulfillment_submitted'
     or redemption.expires_at <= now() then
    raise exception 'redemption cannot be confirmed';
  end if;

  select * into reward
  from public.couple_rewards r
  where r.id = redemption.reward_id
    and r.couple_id = redemption.couple_id
  for update;
  if not found then raise exception 'reward unavailable'; end if;

  select * into wallet
  from public.wallets w
  where w.couple_id = redemption.couple_id
    and w.owner_user_id = redemption.requester_user_id
    and w.wallet_type = 'personal'
  for update;
  if not found or wallet.reserved_balance < redemption.snapshot_price_lc then
    raise exception 'redemption reservation reconciliation failed';
  end if;

  update public.wallets
  set reserved_balance = reserved_balance - redemption.snapshot_price_lc,
      total_spent = total_spent + redemption.snapshot_price_lc
  where id = wallet.id;

  if not reward.unlimited_stock then
    if reward.stock_reserved <= 0 then
      raise exception 'reward stock reservation reconciliation failed';
    end if;
    update public.couple_rewards
    set stock_reserved = stock_reserved - 1
    where id = reward.id;
  end if;

  insert into public.wallet_transactions (
    wallet_id, couple_id, transaction_type, amount,
    related_record_id, source_type, source_id, actor_id,
    idempotency_key, group_id
  ) values (
    wallet.id, redemption.couple_id, 'reward_settlement',
    -redemption.snapshot_price_lc, redemption.id,
    'reward_settlement', redemption.id, actor,
    redemption.idempotency_key, settlement_group
  );

  update public.reward_redemptions
  set state = 'fulfilled',
      fulfilled_at = now(),
      settlement_group_id = settlement_group
  where id = redemption.id;
end;
$$;

create function public.expire_reward_redemptions()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  redemption record;
  count integer := 0;
begin
  select m.couple_id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor;
  if couple is null then raise exception 'active couple required'; end if;

  for redemption in
    select r.id
    from public.reward_redemptions r
    where r.couple_id = couple
      and r.state in ('requested', 'accepted', 'fulfillment_submitted')
      and r.expires_at <= now()
    for update
  loop
    perform private.release_reward_reservation(redemption.id);
    update public.reward_redemptions
    set state = 'expired', expired_at = now()
    where id = redemption.id;
    count := count + 1;
  end loop;
  return count;
end;
$$;

create function public.dispute_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
begin
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found
     or actor not in (redemption.requester_user_id, redemption.responsible_user_id)
     or redemption.state not in ('accepted', 'fulfillment_submitted', 'fulfilled')
     or redemption.couple_id not in (select id from public.my_couple()) then
    raise exception 'redemption cannot be disputed';
  end if;
  update public.reward_redemptions
  set state = 'disputed', disputed_at = now()
  where id = redemption.id;
end;
$$;

create function public.refund_reward_redemption(p_redemption_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  redemption public.reward_redemptions%rowtype;
  reward public.couple_rewards%rowtype;
  wallet public.wallets%rowtype;
  refund_group uuid := gen_random_uuid();
begin
  if not public.can_perform_couple_action('reward.manage') then
    raise exception 'reward operation is not permitted';
  end if;
  select * into redemption
  from public.reward_redemptions r
  where r.id = p_redemption_id
  for update;
  if not found or actor not in (redemption.requester_user_id, redemption.responsible_user_id)
     or redemption.state <> 'fulfilled'
     or redemption.couple_id not in (select id from public.my_couple()) then
    raise exception 'redemption cannot be refunded';
  end if;

  select * into reward
  from public.couple_rewards r
  where r.id = redemption.reward_id
    and r.couple_id = redemption.couple_id
  for update;
  if not found then raise exception 'reward unavailable'; end if;

  select * into wallet
  from public.wallets w
  where w.couple_id = redemption.couple_id
    and w.owner_user_id = redemption.requester_user_id
    and w.wallet_type = 'personal'
  for update;
  if not found or wallet.total_spent < redemption.snapshot_price_lc then
    raise exception 'redemption settlement reconciliation failed';
  end if;

  update public.wallets
  set available_balance = available_balance + redemption.snapshot_price_lc,
      total_spent = total_spent - redemption.snapshot_price_lc
  where id = wallet.id;

  if not reward.unlimited_stock then
    update public.couple_rewards
    set stock_quantity = stock_quantity + 1
    where id = reward.id;
  end if;

  insert into public.wallet_transactions (
    wallet_id, couple_id, transaction_type, amount,
    related_record_id, source_type, source_id, actor_id,
    idempotency_key, group_id
  ) values (
    wallet.id, redemption.couple_id, 'reward_refund',
    redemption.snapshot_price_lc, redemption.id,
    'reward_refund', redemption.id, actor,
    redemption.idempotency_key, refund_group
  );

  update public.reward_redemptions
  set state = 'refunded',
      refunded_at = now(),
      refund_group_id = refund_group
  where id = redemption.id;
end;
$$;

revoke all on function public.redeem_couple_reward(uuid, uuid) from public, anon;
revoke all on function public.accept_reward_redemption(uuid) from public, anon;
revoke all on function public.reject_reward_redemption(uuid) from public, anon;
revoke all on function public.cancel_reward_redemption(uuid) from public, anon;
revoke all on function public.submit_reward_fulfillment(uuid, text) from public, anon;
revoke all on function public.confirm_reward_redemption(uuid) from public, anon;
revoke all on function public.expire_reward_redemptions() from public, anon;
revoke all on function public.dispute_reward_redemption(uuid) from public, anon;
revoke all on function public.refund_reward_redemption(uuid) from public, anon;

grant execute on function public.redeem_couple_reward(uuid, uuid) to authenticated;
grant execute on function public.accept_reward_redemption(uuid) to authenticated;
grant execute on function public.reject_reward_redemption(uuid) to authenticated;
grant execute on function public.cancel_reward_redemption(uuid) to authenticated;
grant execute on function public.submit_reward_fulfillment(uuid, text) to authenticated;
grant execute on function public.confirm_reward_redemption(uuid) to authenticated;
grant execute on function public.expire_reward_redemptions() to authenticated;
grant execute on function public.dispute_reward_redemption(uuid) to authenticated;
grant execute on function public.refund_reward_redemption(uuid) to authenticated;

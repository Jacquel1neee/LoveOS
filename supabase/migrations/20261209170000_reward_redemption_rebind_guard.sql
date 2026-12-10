create or replace function public.accept_reward_redemption(p_redemption_id uuid)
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

create or replace function public.submit_reward_fulfillment(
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
  where p_redemption_id = r.id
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

create or replace function public.confirm_reward_redemption(p_redemption_id uuid)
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

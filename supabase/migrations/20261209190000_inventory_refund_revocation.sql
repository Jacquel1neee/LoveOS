create or replace function public.refund_reward_redemption(p_redemption_id uuid)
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
  if not found
     or redemption.couple_id not in (select id from public.my_couple())
     or actor not in (redemption.requester_user_id, redemption.responsible_user_id)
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

  update public.love_inventory_items
  set state = 'revoked', used_at = now()
  where source_redemption_id = redemption.id
    and state = 'available';

  insert into public.love_inventory_usage(
    item_id, couple_id, actor_id, action, notes
  )
  select i.id, i.couple_id, actor, 'revoked',
         'Revoked automatically because the source redemption was refunded.'
  from public.love_inventory_items i
  where i.source_redemption_id = redemption.id
    and i.state = 'revoked';

  update public.reward_redemptions
  set state = 'refunded',
      refunded_at = now(),
      refund_group_id = refund_group
  where id = redemption.id;
end;
$$;

revoke all on function public.refund_reward_redemption(uuid) from public, anon;
grant execute on function public.refund_reward_redemption(uuid) to authenticated;

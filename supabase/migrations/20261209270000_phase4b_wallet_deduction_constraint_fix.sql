alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_amount_check;

alter table public.wallet_transactions
  add constraint wallet_transactions_amount_check check (
    (
      transaction_type in (
        'mission_reward','mission_bonus','gift_received',
        'shared_contribution_in','reward_refund','deduction_reversal'
      )
      and amount > 0
    )
    or (
      transaction_type in (
        'gift_sent','shared_contribution_out','reward_settlement','rule_deduction'
      )
      and amount < 0
    )
    or (transaction_type='reward_reservation' and amount=0)
  );

alter table public.wallet_transactions
  drop constraint wallet_transactions_actor_id_fkey,
  add constraint wallet_transactions_actor_id_fkey
    foreign key (actor_id) references auth.users(id) on delete cascade;

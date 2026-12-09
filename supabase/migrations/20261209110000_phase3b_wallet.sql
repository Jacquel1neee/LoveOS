create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  owner_user_id uuid references auth.users(id) on delete cascade,
  wallet_type text not null check (wallet_type in ('personal', 'shared')),
  asset text not null default 'LC' check (asset = 'LC'),
  available_balance integer not null default 0 check (available_balance between 0 and 1000000000),
  reserved_balance integer not null default 0 check (reserved_balance between 0 and 1000000000),
  total_earned integer not null default 0 check (total_earned >= 0),
  total_spent integer not null default 0 check (total_spent >= 0),
  total_received integer not null default 0 check (total_received >= 0),
  check (available_balance::bigint + reserved_balance <= 1000000000),
  check ((wallet_type = 'personal') = (owner_user_id is not null)),
  unique (id, couple_id)
);
create unique index wallets_personal_unique on public.wallets(couple_id, owner_user_id) where wallet_type = 'personal';
create unique index wallets_shared_unique on public.wallets(couple_id) where wallet_type = 'shared';

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null,
  couple_id uuid not null,
  transaction_type text not null check (transaction_type in (
    'mission_reward', 'mission_bonus', 'gift_sent', 'gift_received',
    'shared_contribution_out', 'shared_contribution_in'
  )),
  amount integer not null,
  related_record_id uuid,
  source_type text not null,
  source_id uuid not null,
  actor_id uuid not null references auth.users(id),
  idempotency_key uuid,
  group_id uuid not null,
  message text check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  foreign key (wallet_id, couple_id) references public.wallets(id, couple_id) on delete cascade,
  check (
    (transaction_type in ('mission_reward', 'mission_bonus', 'gift_received', 'shared_contribution_in') and amount > 0)
    or (transaction_type in ('gift_sent', 'shared_contribution_out') and amount < 0)
  )
);
create unique index wallet_mission_source_unique on public.wallet_transactions(source_type, source_id, transaction_type)
  where transaction_type in ('mission_reward', 'mission_bonus');
create index wallet_transactions_wallet_created on public.wallet_transactions(wallet_id, created_at);

create table private.wallet_requests (
  actor_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  couple_id uuid not null references public.couples(id) on delete cascade,
  operation text not null,
  recipient uuid,
  amount integer not null,
  message text,
  group_id uuid not null,
  primary key (actor_id, idempotency_key)
);
create table private.mission_wallet_settlements (
  task_id uuid primary key references public.mission_tasks(id) on delete cascade,
  group_id uuid not null
);
revoke all on private.wallet_requests, private.mission_wallet_settlements from public, anon, authenticated;

create function private.create_couple_wallets()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.wallets(couple_id, owner_user_id, wallet_type)
  values (new.id, new.first_user, 'personal'), (new.id, new.second_user, 'personal'),
         (new.id, null, 'shared');
  return new;
end;
$$;
revoke all on function private.create_couple_wallets() from public, anon, authenticated;
create trigger create_couple_wallets after insert on public.couples
  for each row execute function private.create_couple_wallets();

insert into public.wallets(couple_id, owner_user_id, wallet_type)
select c.id, v.owner_id, v.kind from public.couples c
cross join lateral (values (c.first_user, 'personal'), (c.second_user, 'personal'), (null::uuid, 'shared')) v(owner_id, kind);

alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
revoke all on public.wallets, public.wallet_transactions from public, anon, authenticated;
grant select on public.wallets, public.wallet_transactions to authenticated;
create policy wallet_read on public.wallets for select to authenticated using (
  case when public.is_verified_account() then couple_id in (select id from public.my_couple()) else false end
  and (wallet_type = 'shared' or owner_user_id = auth.uid())
);
create policy wallet_transaction_read on public.wallet_transactions for select to authenticated using (
  exists (select 1 from public.wallets w where w.id = wallet_id and w.couple_id = wallet_transactions.couple_id)
);

create or replace function public.can_perform_couple_action(action text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; actor_paused boolean; partner_paused boolean; modes text[]; lead uuid;
begin
  if not public.is_verified_account() then return false; end if;
  select m.couple_id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active' where m.user_id = actor;
  if couple is null then return false; end if;
  if action not in (
    'mission.create', 'mission.assign', 'mission.publish', 'mission.accept',
    'mission.decline', 'mission.start', 'mission.checklist', 'mission.submit',
    'mission.review', 'mission.rate', 'mission.complete', 'mission.cancel',
    'mission.pause', 'mission.resume', 'mission.extension', 'mission.dispute',
    'mission.expire', 'reward.create', 'reward.manage', 'reward.redeem',
    'rule.propose', 'violation.report', 'punishment.propose', 'repair.initiate',
    'wallet.gift', 'wallet.contribute'
  ) then return false; end if;
  select c.active_modes, c.permission_lead into modes, lead from public.couples c where c.id = couple;
  if (action like 'mission.%' or action like 'reward.%' or action like 'wallet.%')
      and not ('mission' = any(modes) or 'rpg' = any(modes)) then return false; end if;
  select m.game_paused into actor_paused from private.active_members m where m.user_id = actor;
  select coalesce(bool_or(m.game_paused), false) into partner_paused
    from private.active_members m where m.couple_id = couple and m.user_id <> actor;
  if (actor_paused or partner_paused)
      and action not in ('mission.decline', 'mission.cancel', 'mission.submit', 'mission.expire') then return false; end if;
  if action in ('mission.create', 'mission.assign', 'mission.publish', 'mission.review', 'mission.rate', 'mission.complete')
      and lead is not null then return lead = actor; end if;
  if action = 'repair.initiate' then return 'repair' = any(modes); end if;
  return true;
end;
$$;

create function public.get_wallet_overview()
returns table (
  wallet_id uuid, couple_id uuid, owner_user_id uuid, wallet_type text, asset text,
  available_balance integer, reserved_balance integer, total_earned integer, total_spent integer,
  total_received integer, daily_earned bigint, daily_spent bigint, weekly_earned bigint,
  weekly_spent bigint, monthly_earned bigint, monthly_spent bigint
) language sql stable security invoker set search_path = ''
as $$
  select w.id, w.couple_id, w.owner_user_id, w.wallet_type, w.asset,
    w.available_balance, w.reserved_balance, w.total_earned, w.total_spent, w.total_received,
    coalesce(sum(t.amount) filter (where t.transaction_type in ('mission_reward','mission_bonus') and t.created_at >= date_trunc('day', now())), 0),
    coalesce(-sum(t.amount) filter (where t.amount < 0 and t.created_at >= date_trunc('day', now())), 0),
    coalesce(sum(t.amount) filter (where t.transaction_type in ('mission_reward','mission_bonus') and t.created_at >= date_trunc('week', now())), 0),
    coalesce(-sum(t.amount) filter (where t.amount < 0 and t.created_at >= date_trunc('week', now())), 0),
    coalesce(sum(t.amount) filter (where t.transaction_type in ('mission_reward','mission_bonus') and t.created_at >= date_trunc('month', now())), 0),
    coalesce(-sum(t.amount) filter (where t.amount < 0 and t.created_at >= date_trunc('month', now())), 0)
  from public.wallets w left join public.wallet_transactions t on t.wallet_id = w.id
  group by w.id;
$$;

create function private.transfer_wallet(p_recipient uuid, p_amount integer, p_message text, p_key uuid, p_operation text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid(); couple uuid; sender public.wallets%rowtype; recipient public.wallets%rowtype;
  prior private.wallet_requests%rowtype; new_group uuid := gen_random_uuid();
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if p_amount is null or p_amount not between 1 and 10000 or p_key is null
      or char_length(coalesce(p_message, '')) > 500 then raise exception 'invalid wallet request'; end if;
  select c.id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  if not public.can_perform_couple_action(case when p_operation = 'gift' then 'wallet.gift' else 'wallet.contribute' end) then
    raise exception 'wallet operation is not permitted';
  end if;
  if p_operation = 'gift' and (p_recipient is null or p_recipient = actor or not exists (
    select 1 from private.active_members m join auth.users u on u.id = m.user_id
    where m.couple_id = couple and m.user_id = p_recipient
      and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
  )) then raise exception 'invalid wallet recipient'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || p_key::text, 0));
  select * into prior from private.wallet_requests r where r.actor_id = actor and r.idempotency_key = p_key;
  if found then
    if prior.couple_id <> couple or prior.operation <> p_operation or prior.recipient is distinct from p_recipient
        or prior.amount <> p_amount or prior.message is distinct from p_message then
      raise exception 'idempotency key already used for a different request';
    end if;
    return prior.group_id;
  end if;
  select * into sender from public.wallets w where w.couple_id = couple and w.owner_user_id = actor and w.wallet_type = 'personal';
  select * into recipient from public.wallets w where w.couple_id = couple and
    ((p_operation = 'gift' and w.wallet_type = 'personal' and w.owner_user_id = p_recipient)
     or (p_operation = 'contribution' and w.wallet_type = 'shared'));
  if sender.id is null or recipient.id is null then raise exception 'wallet not found'; end if;
  perform 1 from public.wallets w where w.id in (sender.id, recipient.id) order by w.id for update;
  select * into sender from public.wallets where id = sender.id;
  select * into recipient from public.wallets where id = recipient.id;
  if sender.available_balance < p_amount then raise exception 'insufficient funds'; end if;
  if recipient.available_balance::bigint + recipient.reserved_balance + p_amount > 1000000000 then
    raise exception 'wallet balance limit exceeded';
  end if;
  update public.wallets set available_balance = available_balance - p_amount, total_spent = total_spent + p_amount where id = sender.id;
  update public.wallets set available_balance = available_balance + p_amount, total_received = total_received + p_amount where id = recipient.id;
  insert into private.wallet_requests values (actor, p_key, couple, p_operation, p_recipient, p_amount, p_message, new_group);
  insert into public.wallet_transactions(wallet_id, couple_id, transaction_type, amount, related_record_id, source_type, source_id, actor_id, idempotency_key, group_id, message)
  values
    (sender.id, couple, case when p_operation = 'gift' then 'gift_sent' else 'shared_contribution_out' end,
     -p_amount, recipient.id, p_operation, new_group, actor, p_key, new_group, p_message),
    (recipient.id, couple, case when p_operation = 'gift' then 'gift_received' else 'shared_contribution_in' end,
     p_amount, sender.id, p_operation, new_group, actor, p_key, new_group, p_message);
  return new_group;
end;
$$;
revoke all on function private.transfer_wallet(uuid, integer, text, uuid, text) from public, anon, authenticated;

create function public.gift_love_coins(p_recipient_user uuid, p_amount integer, p_message text, p_idempotency_key uuid)
returns uuid language sql security definer set search_path = ''
as $$ select private.transfer_wallet(p_recipient_user, p_amount, p_message, p_idempotency_key, 'gift'); $$;
create function public.contribute_to_shared_wallet(p_amount integer, p_message text, p_idempotency_key uuid)
returns uuid language sql security definer set search_path = ''
as $$ select private.transfer_wallet(null, p_amount, p_message, p_idempotency_key, 'contribution'); $$;

create function private.settle_mission_wallet()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare review public.mission_task_reviews%rowtype; wallet public.wallets%rowtype; total integer; settlement uuid := gen_random_uuid();
begin
  if old.status <> 'reviewed' or new.created_by <> auth.uid()
      or not public.can_perform_couple_action('mission.complete')
      or (new.couple_id, new.created_by, new.assigned_to, new.base_reward, new.bonus_reward)
         is distinct from (old.couple_id, old.created_by, old.assigned_to, old.base_reward, old.bonus_reward)
      or not exists (
        select 1 from private.active_members m join auth.users u on u.id = m.user_id
        where m.couple_id = old.couple_id and m.user_id = old.assigned_to
          and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)
      )
  then raise exception 'invalid mission completion'; end if;
  select r.* into review from public.mission_task_reviews r
    join public.mission_task_submissions s on s.id = r.submission_id
    where r.task_id = old.id and r.couple_id = old.couple_id
      and s.submission_number = (select max(s2.submission_number) from public.mission_task_submissions s2 where s2.task_id = old.id);
  if not found or review.decision <> 'approve' or review.reviewer_id <> old.created_by
      or review.bonus_awarded > old.bonus_reward then raise exception 'approved mission review required'; end if;
  insert into private.mission_wallet_settlements values (old.id, settlement);
  select * into wallet from public.wallets w
    where w.couple_id = old.couple_id and w.owner_user_id = old.assigned_to and w.wallet_type = 'personal' for update;
  if not found then raise exception 'wallet not found'; end if;
  total := old.base_reward + review.bonus_awarded;
  if wallet.available_balance::bigint + wallet.reserved_balance + total > 1000000000 then
    raise exception 'wallet balance limit exceeded';
  end if;
  update public.wallets set available_balance = available_balance + total, total_earned = total_earned + total where id = wallet.id;
  if old.base_reward > 0 then
    insert into public.wallet_transactions(wallet_id, couple_id, transaction_type, amount, related_record_id, source_type, source_id, actor_id, group_id)
    values (wallet.id, old.couple_id, 'mission_reward', old.base_reward, old.id, 'mission', old.id, auth.uid(), settlement);
  end if;
  if review.bonus_awarded > 0 then
    insert into public.wallet_transactions(wallet_id, couple_id, transaction_type, amount, related_record_id, source_type, source_id, actor_id, group_id)
    values (wallet.id, old.couple_id, 'mission_bonus', review.bonus_awarded, review.id, 'mission', old.id, auth.uid(), settlement);
  end if;
  return new;
end;
$$;
revoke all on function private.settle_mission_wallet() from public, anon, authenticated;
create trigger settle_mission_wallet before update of status on public.mission_tasks
  for each row when (new.status = 'completed') execute function private.settle_mission_wallet();

create function private.reject_completed_mission_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'invalid mission completion';
end;
$$;
revoke all on function private.reject_completed_mission_insert() from public, anon, authenticated;
create trigger reject_completed_mission_insert before insert on public.mission_tasks
  for each row when (new.status = 'completed') execute function private.reject_completed_mission_insert();

revoke all on function public.get_wallet_overview() from public, anon;
revoke all on function public.gift_love_coins(uuid, integer, text, uuid) from public, anon;
revoke all on function public.contribute_to_shared_wallet(integer, text, uuid) from public, anon;
grant execute on function public.get_wallet_overview() to authenticated;
grant execute on function public.gift_love_coins(uuid, integer, text, uuid) to authenticated;
grant execute on function public.contribute_to_shared_wallet(integer, text, uuid) to authenticated;

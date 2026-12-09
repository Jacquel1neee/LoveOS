begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000061', 'w1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000062', 'w2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000063', 'w3@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000064', 'w4@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000065', 'w5@example.test', 'authenticated', 'authenticated', now(), now(), null),
 ('00000000-0000-0000-0000-000000000066', 'w6@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table wallet_fixtures (key text primary key, id uuid, token text);
grant all on wallet_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
insert into public.profiles values (auth.uid(), 'W1', now(), now());
insert into wallet_fixtures select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
insert into public.profiles values (auth.uid(), 'W2', now(), now());
select public.accept_couple_invitation((select token from wallet_fixtures where key = 'a'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
insert into wallet_fixtures(key, id) select 'couple_a', public.confirm_couple_invitation((select id from wallet_fixtures where key = 'a'));
select is((select count(*) from public.wallets), 2::bigint, 'member sees personal and shared wallets');
select is((select count(*) from public.get_wallet_overview() where available_balance = 0 and reserved_balance = 0
  and total_earned = 0 and total_spent = 0 and total_received = 0), 2::bigint, 'visible wallets start at true zero');
reset role;
select is((select count(*) from public.wallets where couple_id = (select id from wallet_fixtures where key = 'couple_a')
  and available_balance = 0 and reserved_balance = 0 and total_earned = 0 and total_spent = 0 and total_received = 0),
  3::bigint, 'all three wallets start at zero');
set local role authenticated;
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000001')$$,
  'P0001', 'wallet operation is not permitted', 'wallet operations require mission or rpg mode');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000063', true);
insert into public.profiles values (auth.uid(), 'W3', now(), now());
insert into wallet_fixtures select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000064', true);
insert into public.profiles values (auth.uid(), 'W4', now(), now());
select public.accept_couple_invitation((select token from wallet_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000063', true);
insert into wallet_fixtures(key, id) select 'couple_b', public.confirm_couple_invitation((select id from wallet_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
insert into wallet_fixtures(key, id) values ('mode', public.propose_couple_modes(array['mission'], null, null));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select public.decide_couple_modes((select id from wallet_fixtures where key = 'mode'), true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
insert into wallet_fixtures(key, id) values ('task', public.create_mission_task(
  '00000000-0000-0000-0000-000000000062', 'Wallet task', '', 'one_time', 'normal', null,
  'normal', current_date, current_date + 1, 100, 25, '', '[]'::jsonb,
  '[{"key":"quality","label":"Quality","weight":100}]'::jsonb));
select throws_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'task'), 'complete', '{}'),
  'P0001', 'mission cannot be completed', 'unreviewed task cannot complete');
reset role;
select throws_ok(format('update public.mission_tasks set status = %L where id = %L', 'completed',
  (select id from wallet_fixtures where key = 'task')), 'P0001', 'invalid mission completion',
  'settlement trigger rejects invalid direct status transitions');
set local role authenticated;
select public.transition_mission_task((select id from wallet_fixtures where key = 'task'), 'publish', '{}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select public.transition_mission_task((select id from wallet_fixtures where key = 'task'), 'accept', '{}');
select public.transition_mission_task((select id from wallet_fixtures where key = 'task'), 'start', '{}');
select public.transition_mission_task((select id from wallet_fixtures where key = 'task'), 'submit', '{"notes":"Done"}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
select public.transition_mission_task((select id from wallet_fixtures where key = 'task'), 'review',
  '{"decision":"approve","scores":{"quality":100},"bonus_awarded":20}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select throws_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'task'), 'complete', '{}'),
  'P0001', 'mission cannot be completed', 'assignee cannot complete reviewed task');
reset role;
update public.wallets set available_balance = 999999900 where owner_user_id = '00000000-0000-0000-0000-000000000062';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
select throws_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'task'), 'complete', '{}'),
  'P0001', 'wallet balance limit exceeded', 'reward exceeding balance cap aborts completion');
select is((select status from public.mission_tasks where id = (select id from wallet_fixtures where key = 'task')),
  'reviewed', 'failed allocation rolls task status back');
reset role;
select is((select count(*) from private.mission_wallet_settlements), 0::bigint, 'failed allocation rolls settlement back');
update public.wallets set available_balance = 0 where owner_user_id = '00000000-0000-0000-0000-000000000062';
set local role authenticated;
select lives_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'task'), 'complete', '{}'), 'creator completes and settles');
select throws_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'task'), 'complete', '{}'),
  'P0001', 'mission cannot be completed', 'completion cannot be replayed');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select is((select available_balance from public.wallets where wallet_type = 'personal'), 120, 'assignee receives base plus approved bonus');
select is((select total_earned from public.wallets where wallet_type = 'personal'), 120, 'reward increases earned total');
select is((select count(*) from public.wallet_transactions where transaction_type in ('mission_reward', 'mission_bonus')), 2::bigint, 'reward and bonus recorded separately');
select is((select daily_earned from public.get_wallet_overview() where wallet_type = 'personal'), 120::bigint, 'overview reports earned aggregate');
select is((select weekly_earned from public.get_wallet_overview() where wallet_type = 'personal'), 120::bigint, 'overview reports weekly earned');
select is((select monthly_earned from public.get_wallet_overview() where wallet_type = 'personal'), 120::bigint, 'overview reports monthly earned');
select throws_ok($$select public.gift_love_coins('00000000-0000-0000-0000-000000000061', 121, null, '10000000-0000-0000-0000-000000000002')$$,
  'P0001', 'insufficient funds', 'overdraft rejected');
select throws_ok($$select public.contribute_to_shared_wallet(10001, null, '10000000-0000-0000-0000-000000000003')$$,
  'P0001', 'invalid wallet request', 'operation cap enforced');
select throws_ok($$select public.contribute_to_shared_wallet(0, null, '10000000-0000-0000-0000-000000000003')$$,
  'P0001', 'invalid wallet request', 'zero transfer rejected');
select throws_ok(format('select public.contribute_to_shared_wallet(1, %L, %L)', repeat('x', 501), '10000000-0000-0000-0000-000000000003'),
  'P0001', 'invalid wallet request', 'message length bounded');
insert into wallet_fixtures(key, id) values ('gift', public.gift_love_coins(
  '00000000-0000-0000-0000-000000000061', 30, 'hello', '10000000-0000-0000-0000-000000000004'));
select is(public.gift_love_coins('00000000-0000-0000-0000-000000000061', 30, 'hello',
  '10000000-0000-0000-0000-000000000004'), (select id from wallet_fixtures where key = 'gift'), 'identical gift returns same group');
select throws_ok($$select public.gift_love_coins('00000000-0000-0000-0000-000000000061', 31, 'hello', '10000000-0000-0000-0000-000000000004')$$,
  'P0001', 'idempotency key already used for a different request', 'changed request rejected');
select throws_ok($$select public.gift_love_coins('00000000-0000-0000-0000-000000000061', 30, 'changed', '10000000-0000-0000-0000-000000000004')$$,
  'P0001', 'idempotency key already used for a different request', 'changed message rejected');
select throws_ok($$select public.contribute_to_shared_wallet(30, 'hello', '10000000-0000-0000-0000-000000000004')$$,
  'P0001', 'idempotency key already used for a different request', 'key cannot be reused across operations');
insert into wallet_fixtures(key, id) values ('contribution', public.contribute_to_shared_wallet(20, null, '10000000-0000-0000-0000-000000000005'));
select is(public.contribute_to_shared_wallet(20, null, '10000000-0000-0000-0000-000000000005'),
  (select id from wallet_fixtures where key = 'contribution'), 'contribution replay returns same group');
select is((select available_balance from public.wallets where wallet_type = 'personal'), 70, 'duplicate transfers do not debit twice');
select is((select daily_spent from public.get_wallet_overview() where wallet_type = 'personal'), 50::bigint, 'overview reports spent aggregate');
select is((select weekly_spent from public.get_wallet_overview() where wallet_type = 'personal'), 50::bigint, 'overview reports weekly spent');
select is((select monthly_spent from public.get_wallet_overview() where wallet_type = 'personal'), 50::bigint, 'overview reports monthly spent');
select is((select available_balance from public.wallets where wallet_type = 'shared'), 20, 'shared contribution credited');
select throws_ok('insert into public.wallets default values', '42501', 'permission denied for table wallets', 'clients cannot insert wallets');
select throws_ok('update public.wallets set available_balance = 10', '42501', 'permission denied for table wallets', 'clients cannot update wallet');
select throws_ok('delete from public.wallets', '42501', 'permission denied for table wallets', 'clients cannot delete wallets');
select throws_ok('delete from public.wallet_transactions', '42501', 'permission denied for table wallet_transactions', 'clients cannot delete ledger');
select throws_ok('update public.wallet_transactions set amount = 5', '42501', 'permission denied for table wallet_transactions', 'clients cannot modify ledger');
select throws_ok($$insert into public.wallet_transactions default values$$, '42501', 'permission denied for table wallet_transactions', 'clients cannot insert ledger entries');
select throws_ok($$select public.gift_love_coins('00000000-0000-0000-0000-000000000063', 1, null, '10000000-0000-0000-0000-000000000006')$$,
  'P0001', 'invalid wallet recipient', 'cross-couple gift rejected');
select public.pause_couple_game(null);
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000007')$$,
  'P0001', 'wallet operation is not permitted', 'pause blocks wallet transfers');
insert into wallet_fixtures(key, id) values ('resume', public.propose_couple_game_resume());
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
select public.decide_couple_game_resume((select id from wallet_fixtures where key = 'resume'), true);
select is((select available_balance from public.wallets where wallet_type = 'personal'), 30, 'gift recipient credited');
select is((select total_received from public.wallets where wallet_type = 'personal'), 30, 'gift counted as received, not earned');
select is((select count(*) from public.wallet_transactions where transaction_type in ('mission_reward', 'mission_bonus', 'gift_sent')),
  0::bigint, 'partner personal ledger is private');
reset role;
update public.wallets set available_balance = 999999999 where wallet_type = 'shared' and couple_id = (select id from wallet_fixtures where key = 'couple_a');
set local role authenticated;
select throws_ok($$select public.contribute_to_shared_wallet(2, null, '10000000-0000-0000-0000-000000000008')$$,
  'P0001', 'wallet balance limit exceeded', 'transfer recipient balance cap enforced');
reset role;
update public.wallets set available_balance = 20, reserved_balance = 999999979 where wallet_type = 'shared' and couple_id = (select id from wallet_fixtures where key = 'couple_a');
set local role authenticated;
select throws_ok($$select public.contribute_to_shared_wallet(2, null, '10000000-0000-0000-0000-000000000008')$$,
  'P0001', 'wallet balance limit exceeded', 'balance cap includes reserved funds');
reset role;
update public.wallets set reserved_balance = 0 where wallet_type = 'shared' and couple_id = (select id from wallet_fixtures where key = 'couple_a');
select is((select count(*) from public.wallet_transactions where group_id = (select id from wallet_fixtures where key = 'gift')),
  2::bigint, 'gift replay produced exactly two ledger entries');
select throws_ok(
  format('insert into private.mission_wallet_settlements select task_id, group_id from private.mission_wallet_settlements where task_id = %L',
    (select id from wallet_fixtures where key = 'task')),
  '23505', 'duplicate key value violates unique constraint "mission_wallet_settlements_pkey"', 'task settlement is unique');
select throws_ok(
  $$insert into public.wallet_transactions(wallet_id, couple_id, transaction_type, amount, source_type, source_id, actor_id, group_id)
    select wallet_id, couple_id, transaction_type, amount, source_type, source_id, actor_id, group_id
    from public.wallet_transactions where transaction_type = 'mission_reward' limit 1$$,
  '23505', 'duplicate key value violates unique constraint "wallet_mission_source_unique"', 'mission source cannot be credited twice');
select is((select count(*) from public.wallets w where w.couple_id = (select id from wallet_fixtures where key = 'couple_a')
  and (w.available_balance <> (select coalesce(sum(t.amount), 0) from public.wallet_transactions t where t.wallet_id = w.id)
    or w.total_earned <> (select coalesce(sum(t.amount), 0) from public.wallet_transactions t where t.wallet_id = w.id and t.transaction_type in ('mission_reward', 'mission_bonus'))
    or w.total_spent <> (select coalesce(-sum(t.amount), 0) from public.wallet_transactions t where t.wallet_id = w.id and t.amount < 0)
    or w.total_received <> (select coalesce(sum(t.amount), 0) from public.wallet_transactions t where t.wallet_id = w.id and t.transaction_type in ('gift_received', 'shared_contribution_in')))),
  0::bigint, 'wallets reconcile with ledger');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000063', true);
select is((select count(*) from public.wallets where couple_id = (select id from wallet_fixtures where key = 'couple_a')), 0::bigint, 'other couple cannot read wallets');
select is((select count(*) from public.wallet_transactions), 0::bigint, 'unrelated user cannot read ledger');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000066', true);
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000009')$$,
  'P0001', 'active couple required', 'unbound user cannot transfer');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000065', true);
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000009')$$,
  'P0001', 'verified account required', 'unverified user cannot transfer');
select is((select count(*) from public.wallets), 0::bigint, 'unverified user cannot read wallets');
reset role;
update auth.users set email_confirmed_at = null where id = '00000000-0000-0000-0000-000000000062';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select is((select count(*) from public.wallets), 0::bigint, 'unverified active member cannot read wallets');
select is((select count(*) from public.wallet_transactions), 0::bigint, 'unverified active member cannot read ledger');
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000011')$$,
  'P0001', 'verified account required', 'unverified active member cannot transfer');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
select throws_ok($$select public.gift_love_coins('00000000-0000-0000-0000-000000000062', 1, null, '10000000-0000-0000-0000-000000000012')$$,
  'P0001', 'invalid wallet recipient', 'gift recipient must remain verified');
reset role;
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-000000000062';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
insert into wallet_fixtures(key, id) values ('large_task', public.create_mission_task(
  '00000000-0000-0000-0000-000000000062', 'Maximum reward', '', 'one_time', 'normal', null,
  'normal', current_date, current_date + 1, 10000, 10000, '', '[]'::jsonb,
  '[{"key":"quality","label":"Quality","weight":100}]'::jsonb));
select public.transition_mission_task((select id from wallet_fixtures where key = 'large_task'), 'publish', '{}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select public.transition_mission_task((select id from wallet_fixtures where key = 'large_task'), 'accept', '{}');
select public.transition_mission_task((select id from wallet_fixtures where key = 'large_task'), 'start', '{}');
select public.transition_mission_task((select id from wallet_fixtures where key = 'large_task'), 'submit', '{"notes":"Done"}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000061', true);
select public.transition_mission_task((select id from wallet_fixtures where key = 'large_task'), 'review',
  '{"decision":"approve","scores":{"quality":100},"bonus_awarded":10000}');
select lives_ok(format('select public.transition_mission_task(%L, %L, %L::jsonb)',
  (select id from wallet_fixtures where key = 'large_task'), 'complete', '{}'), 'valid 20000 LC mission settlement succeeds');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000062', true);
select is((select available_balance from public.wallets where wallet_type = 'personal'), 20070,
  'maximum base and bonus are both credited');
select public.unbind_couple();
select is((select count(*) from public.wallets), 0::bigint, 'former member cannot read wallets');
select is((select count(*) from public.wallet_transactions), 0::bigint, 'former member cannot read ledger');
select throws_ok($$select public.contribute_to_shared_wallet(1, null, '10000000-0000-0000-0000-000000000010')$$,
  'P0001', 'active couple required', 'former member cannot transfer');
select * from finish();
rollback;

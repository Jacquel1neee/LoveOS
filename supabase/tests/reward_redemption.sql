begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000071', 'rr1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000072', 'rr2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000073', 'rr3@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000074', 'rr4@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table reward_redemption_fixtures (
  key text primary key,
  id uuid,
  token text
);
grant all on reward_redemption_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
insert into public.profiles values (auth.uid(), 'RR1', now(), now());
insert into reward_redemption_fixtures
select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
insert into public.profiles values (auth.uid(), 'RR2', now(), now());
select public.accept_couple_invitation((select token from reward_redemption_fixtures where key = 'a'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
select public.confirm_couple_invitation((select id from reward_redemption_fixtures where key = 'a'));
insert into reward_redemption_fixtures(key, id)
values ('mode', public.propose_couple_modes(array['mission'], null, null));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
select public.decide_couple_modes((select id from reward_redemption_fixtures where key = 'mode'), true);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
insert into reward_redemption_fixtures(key, id)
values ('reward', public.create_couple_reward(
  null, 'Dinner invitation', 'A mutually agreed dinner plan.', 'custom_rewards', 'meal',
  300, 2, false, 'common', null, null,
  'Plan the meal together.', 'Respect dietary preferences.',
  true, 'Either partner may decline or reschedule.',
  '00000000-0000-0000-0000-000000000072'
));
select lives_ok(
  format('select public.set_couple_reward_enabled(%L::uuid, true)',
    (select id from reward_redemption_fixtures where key = 'reward')),
  'manager enables finite-stock reward'
);
reset role;
update public.wallets
set available_balance = 1000
where couple_id = (select m.couple_id from private.active_members m where m.user_id = '00000000-0000-0000-0000-000000000071')
  and owner_user_id = '00000000-0000-0000-0000-000000000071';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);

insert into reward_redemption_fixtures(key, id)
values ('redeem', public.redeem_couple_reward(
  (select id from reward_redemption_fixtures where key = 'reward'),
  '10000000-0000-0000-0000-000000000071'
));
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'redeem')),
  'requested', 'redemption enters requested state'
);
select is(
  (select available_balance from public.wallets where wallet_type = 'personal'),
  700, 'reservation moves 300 LC from available to reserved'
);
select is(
  (select reserved_balance from public.wallets where wallet_type = 'personal'),
  300, 'reserved balance stores 300 LC'
);
select is(
  (select stock_quantity from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  1, 'reservation reduces available stock'
);
select is(
  (select stock_reserved from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  1, 'reservation tracks reserved stock'
);
select is(
  public.redeem_couple_reward(
    (select id from reward_redemption_fixtures where key = 'reward'),
    '10000000-0000-0000-0000-000000000071'
  ),
  (select id from reward_redemption_fixtures where key = 'redeem'),
  'same idempotency replay returns the original redemption'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
select lives_ok(
  format('select public.accept_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'redeem')),
  'responsible partner accepts'
);
select lives_ok(
  format($$select public.submit_reward_fulfillment(%L::uuid, 'The meal plan is ready.')$$,
    (select id from reward_redemption_fixtures where key = 'redeem')),
  'responsible partner submits fulfillment'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
select lives_ok(
  format('select public.confirm_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'redeem')),
  'requester confirms and settles exactly once'
);
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'redeem')),
  'fulfilled', 'settled redemption is fulfilled'
);
select is(
  (select available_balance from public.wallets where wallet_type = 'personal'),
  700, 'settlement keeps 300 LC reserved spending out of available'
);
select is(
  (select reserved_balance from public.wallets where wallet_type = 'personal'),
  0, 'settlement releases 300 LC reservation'
);
select is(
  (select total_spent from public.wallets where wallet_type = 'personal'),
  300, 'settlement adds 300 LC to lifetime spending'
);
select is(
  (select stock_reserved from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  0, 'settlement consumes reserved stock'
);
select throws_ok(
  format('select public.confirm_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'redeem')),
  'P0001', 'redemption cannot be confirmed',
  'duplicate settlement is rejected'
);

select is(
  (select count(*) from public.love_inventory_items
   where source_redemption_id = (select id from reward_redemption_fixtures where key = 'redeem')),
  1::bigint, 'successful settlement atomically issues one inventory item'
);
select is(
  (select voucher_type from public.love_inventory_items
   where source_redemption_id = (select id from reward_redemption_fixtures where key = 'redeem')),
  'wish_invitation_voucher', 'custom redemption issues a supported wish invitation voucher'
);
select lives_ok(
  $$select public.consume_love_inventory_item(
    (select id from public.love_inventory_items
     where source_redemption_id = (select id from reward_redemption_fixtures where key = 'redeem'))
  )$$,
  'voucher owner can consume an available invitation voucher'
);
select throws_ok(
  $$select public.consume_love_inventory_item(
    (select id from public.love_inventory_items
     where source_redemption_id = (select id from reward_redemption_fixtures where key = 'redeem'))
  )$$,
  'P0001', 'inventory item is unavailable',
  'duplicate voucher consumption is rejected'
);

select lives_ok(
  format('select public.refund_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'redeem')),
  'authorized participant refunds fulfilled redemption'
);
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'redeem')),
  'refunded', 'refund state is recorded'
);
select is(
  (select available_balance from public.wallets where wallet_type = 'personal'),
  1000, 'refund restores available balance'
);
select is(
  (select total_spent from public.wallets where wallet_type = 'personal'),
  0, 'refund reverses settled spending'
);
select is(
  (select stock_quantity from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  2, 'refund restores stock'
);
select is(
  (select state from public.love_inventory_items
   where source_redemption_id = (select id from reward_redemption_fixtures where key = 'redeem')),
  'used', 'already-consumed inventory remains in used state after refund'
);

insert into reward_redemption_fixtures(key, id)
values ('cancel', public.redeem_couple_reward(
  (select id from reward_redemption_fixtures where key = 'reward'),
  '10000000-0000-0000-0000-000000000072'
));
select lives_ok(
  format('select public.cancel_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'cancel')),
  'requester cancels requested redemption'
);
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'cancel')),
  'cancelled', 'cancellation state is recorded'
);
select is(
  (select available_balance from public.wallets where wallet_type = 'personal'),
  1000, 'cancellation releases reserved points'
);
select is(
  (select stock_quantity from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  2, 'cancellation restores stock'
);

insert into reward_redemption_fixtures(key, id)
values ('reject', public.redeem_couple_reward(
  (select id from reward_redemption_fixtures where key = 'reward'),
  '10000000-0000-0000-0000-000000000073'
));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
select lives_ok(
  format('select public.reject_reward_redemption(%L::uuid)',
    (select id from reward_redemption_fixtures where key = 'reject')),
  'responsible partner rejects redemption'
);
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'reject')),
  'rejected', 'rejection state is recorded'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);

insert into reward_redemption_fixtures(key, id)
values ('expire', public.redeem_couple_reward(
  (select id from reward_redemption_fixtures where key = 'reward'),
  '10000000-0000-0000-0000-000000000074'
));
reset role;
update public.reward_redemptions
set expires_at = now() - interval '1 minute'
where id = (select id from reward_redemption_fixtures where key = 'expire');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
select is(public.expire_reward_redemptions() >= 1, true, 'lazy expiration releases an eligible redemption');
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'expire')),
  'expired', 'expiration state is recorded'
);
select is(
  (select available_balance from public.wallets where wallet_type = 'personal'),
  1000, 'expiration restores available points'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000073', true);
insert into public.profiles values (auth.uid(), 'RR3', now(), now());
insert into reward_redemption_fixtures
select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000074', true);
insert into public.profiles values (auth.uid(), 'RR4', now(), now());
select public.accept_couple_invitation((select token from reward_redemption_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000073', true);
select public.confirm_couple_invitation((select id from reward_redemption_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000073', true);
select throws_ok(
  format($$select public.redeem_couple_reward(%L::uuid, '10000000-0000-0000-0000-000000000075')$$,
    (select id from reward_redemption_fixtures where key = 'reward')),
  'P0001', 'reward operation is not permitted',
  'couple B cannot redeem couple A reward'
);
select throws_ok(
  $$insert into public.reward_redemptions default values$$,
  '42501', 'permission denied for table reward_redemptions',
  'authenticated clients cannot directly write redemptions'
);
select throws_ok(
  $$insert into public.love_inventory_items default values$$,
  '42501', 'permission denied for table love_inventory_items',
  'authenticated clients cannot directly write inventory'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
insert into reward_redemption_fixtures(key, id)
values ('unbind_pending', public.redeem_couple_reward(
  (select id from reward_redemption_fixtures where key = 'reward'),
  '10000000-0000-0000-0000-000000000077'
));
select lives_ok('select public.pause_couple_game(null)', 'member pauses game participation');
select throws_ok(
  format($$select public.redeem_couple_reward(%L::uuid, '10000000-0000-0000-0000-000000000076')$$,
    (select id from reward_redemption_fixtures where key = 'reward')),
  'P0001', 'reward operation is not permitted',
  'pause blocks inappropriate new redemption obligations'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000072', true);
select lives_ok('select public.unbind_couple()', 'partner unbinds couple');
select is(
  (select count(*) from public.reward_redemptions),
  0::bigint, 'former partner loses redemption record access'
);

reset role;
select is(
  (select state from public.reward_redemptions where id = (select id from reward_redemption_fixtures where key = 'unbind_pending')),
  'cancelled', 'unbinding cancels pending redemption'
);
select is(
  (select reserved_balance from public.wallets where owner_user_id = '00000000-0000-0000-0000-000000000071'),
  0, 'unbinding releases reserved points'
);
select is(
  (select available_balance from public.wallets where owner_user_id = '00000000-0000-0000-0000-000000000071'),
  1000, 'unbinding restores available points'
);
select is(
  (select stock_reserved from public.couple_rewards where id = (select id from reward_redemption_fixtures where key = 'reward')),
  0, 'unbinding releases reserved stock'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000071', true);
insert into reward_redemption_fixtures(key,id)
values ('delete_challenge', public.prepare_account_deletion());
reset role;
insert into auth.sessions(id,user_id,created_at,updated_at)
values (
  '20000000-0000-0000-0000-000000000071',
  '00000000-0000-0000-0000-000000000071',
  clock_timestamp(), clock_timestamp()
);
set local role authenticated;
select set_config('request.jwt.claims',
 '{"sub":"00000000-0000-0000-0000-000000000071","session_id":"20000000-0000-0000-0000-000000000071","role":"authenticated"}', true);
select lives_ok(
 format('select public.delete_own_account(%L::uuid)',
   (select id from reward_redemption_fixtures where key = 'delete_challenge')),
 'reauthenticated user can delete after reward and reservation history'
);
reset role;
select is(
 (select count(*) from auth.users where id='00000000-0000-0000-0000-000000000071'),
 0::bigint, 'account is deleted with historical redemption records'
);

select * from finish();
rollback;

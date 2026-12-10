begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000081', 'g1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000082', 'g2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000083', 'g3@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000084', 'g4@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table gift_fixtures (key text primary key, id uuid, token text);
grant all on gift_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
insert into public.profiles values (auth.uid(), 'G1', now(), now());
insert into gift_fixtures select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000082', true);
insert into public.profiles values (auth.uid(), 'G2', now(), now());
select public.accept_couple_invitation((select token from gift_fixtures where key = 'a'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
select public.confirm_couple_invitation((select id from gift_fixtures where key = 'a'));

insert into gift_fixtures(key, id)
values ('gift', public.create_love_gift_request(
  '00000000-0000-0000-0000-000000000081',
  '00000000-0000-0000-0000-000000000082',
  1000, 'Milk tea fund', 'Choose any comforting drink.',
  '10000000-0000-0000-0000-000000000081'
));
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'gift')),
  'requested', 'external gift request starts requested'
);
select is(
  public.create_love_gift_request(
    '00000000-0000-0000-0000-000000000081',
    '00000000-0000-0000-0000-000000000082',
    1000, 'Milk tea fund', 'Choose any comforting drink.',
    '10000000-0000-0000-0000-000000000081'
  ),
  (select id from gift_fixtures where key = 'gift'),
  'identical replay returns the same gift request'
);
select throws_ok(
  $$select public.create_love_gift_request(
    '00000000-0000-0000-0000-000000000081',
    '00000000-0000-0000-0000-000000000082',
    2000, 'Changed purpose', null,
    '10000000-0000-0000-0000-000000000081'
  )$$,
  'P0001', 'idempotency key already used for a different request',
  'changed idempotency payload is rejected'
);
select throws_ok(
  $$select public.create_love_gift_request(
    '00000000-0000-0000-0000-000000000081',
    '00000000-0000-0000-0000-000000000083',
    1000, 'Cross-couple gift', null,
    '10000000-0000-0000-0000-000000000082'
  )$$,
  'P0001', 'invalid love gift recipient',
  'cross-couple recipient is rejected'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000082', true);
select lives_ok(
  format('select public.accept_love_gift_request(%L::uuid)',
    (select id from gift_fixtures where key = 'gift')),
  'recipient accepts gift request'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
select lives_ok(
  format('select public.mark_love_gift_paid(%L::uuid)',
    (select id from gift_fixtures where key = 'gift')),
  'payer can mark external transfer paid'
);
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'gift')),
  'sender_marked_paid', 'paid state is recorded without transfer'
);
select lives_ok(
  $$select public.set_love_gift_monthly_budget(5000)$$,
  'payer sets monthly gift budget'
);
select is(
  (select monthly_limit_cents from public.get_love_gift_budget_summary()),
  5000, 'monthly gift budget summary exposes the set limit'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000082', true);
select lives_ok(
  format('select public.acknowledge_love_gift(%L::uuid)',
    (select id from gift_fixtures where key = 'gift')),
  'recipient acknowledges external gift'
);
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'gift')),
  'recipient_acknowledged', 'acknowledged state is recorded'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
insert into gift_fixtures(key, id)
values ('cancel', public.create_love_gift_request(
  '00000000-0000-0000-0000-000000000081',
  '00000000-0000-0000-0000-000000000082',
  3000, 'Dinner fund', null,
  '10000000-0000-0000-0000-000000000083'
));
select lives_ok(
  format('select public.cancel_love_gift_request(%L::uuid)',
    (select id from gift_fixtures where key = 'cancel')),
  'requester cancels gift request'
);
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'cancel')),
  'cancelled', 'cancellation state is recorded'
);

insert into gift_fixtures(key, id)
values ('reject', public.create_love_gift_request(
  '00000000-0000-0000-0000-000000000081',
  '00000000-0000-0000-0000-000000000082',
  5000, 'Shopping gift', null,
  '10000000-0000-0000-0000-000000000084'
));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000082', true);
select lives_ok(
  format('select public.reject_love_gift_request(%L::uuid)',
    (select id from gift_fixtures where key = 'reject')),
  'recipient rejects gift request'
);
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'reject')),
  'rejected', 'declining a gift creates no penalty'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
insert into gift_fixtures(key, id)
values ('expire', public.create_love_gift_request(
  '00000000-0000-0000-0000-000000000081',
  '00000000-0000-0000-0000-000000000082',
  2000, 'Date fund', null,
  '10000000-0000-0000-0000-000000000085'
));
reset role;
update public.love_gift_requests
set expires_at = now() - interval '1 minute'
where id = (select id from gift_fixtures where key = 'expire');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
select is(public.expire_love_gift_requests() >= 1, true, 'lazy expiration expires gift requests');
select is(
  (select state from public.love_gift_requests where id = (select id from gift_fixtures where key = 'expire')),
  'expired', 'expired state is recorded'
);

select throws_ok(
  $$insert into public.love_gift_requests default values$$,
  '42501', 'permission denied for table love_gift_requests',
  'authenticated clients cannot directly write gift requests'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000083', true);
insert into public.profiles values (auth.uid(), 'G3', now(), now());
insert into gift_fixtures select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000084', true);
insert into public.profiles values (auth.uid(), 'G4', now(), now());
select public.accept_couple_invitation((select token from gift_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000083', true);
select public.confirm_couple_invitation((select id from gift_fixtures where key = 'b'));
select is(
  (select count(*) from public.love_gift_requests),
  0::bigint, 'other couple cannot read gift requests'
);
select throws_ok(
  format($$select public.accept_love_gift_request(%L::uuid)$$,
    (select id from gift_fixtures where key = 'gift')),
  'P0001', 'gift request cannot be accepted',
  'cross-couple user cannot accept old gift'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000081', true);
select lives_ok('select public.unbind_couple()', 'member unbinds');
select is(
  (select count(*) from public.love_gift_requests),
  0::bigint, 'former partner loses gift request access'
);

select * from finish();
rollback;

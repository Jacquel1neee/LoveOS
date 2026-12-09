begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
  ('00000000-0000-0000-0000-000000000011', 'eleven@example.test', 'authenticated', 'authenticated', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000012', 'twelve@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table test_invitations (name text primary key, invitation_id uuid, invitation_token text);
grant all on test_invitations to authenticated;

set local role anon;
select throws_ok('select public.create_couple_invitation()', '42501', null, 'anonymous user cannot create invitation');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Eleven');
insert into test_invitations select 'expired', invitation_id, invitation_token from public.create_couple_invitation();
reset role;
update private.invitations set expires_at = now() - interval '1 second'
  where id = (select invitation_id from test_invitations where name = 'expired');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Twelve');
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'expired')), 'invalid', 'expired invitation cannot be accepted');
select throws_ok(
  'insert into public.profiles (user_id, display_name) values (''00000000-0000-0000-0000-000000000011'', ''Impersonator'')',
  '42501', null, 'profile impersonation is denied'
);
select throws_ok(
  'insert into public.couples (first_user, second_user) values (''00000000-0000-0000-0000-000000000011'', ''00000000-0000-0000-0000-000000000012'')',
  '42501', null, 'direct couple creation is denied'
);
select throws_ok(
  'select * from private.invitations',
  '42501', null, 'invitation hashes are not visible to clients'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
insert into test_invitations select 'cancelled', invitation_id, invitation_token from public.create_couple_invitation();
select lives_ok(
  format('select public.cancel_couple_invitation(%L::uuid)', (select invitation_id from test_invitations where name = 'cancelled')),
  'creator may cancel an invitation'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'cancelled')), 'invalid', 'cancelled invitation cannot be accepted');
select throws_ok(
  format('select public.cancel_couple_invitation(%L::uuid)', (select invitation_id from test_invitations where name = 'expired')),
  'P0001', 'invitation cannot be cancelled', 'non-creator cannot cancel an invitation'
);
select is(
  (select result from (
    select public.accept_couple_invitation('bad') as result, n
    from generate_series(1, 19) as n
  ) attempts order by n desc limit 1),
  'rate_limited', 'invalid invitation attempts are rate limited'
);
select is((select count(*) from public.couples), 0::bigint, 'denied operations create no couple');
select * from finish();
rollback;

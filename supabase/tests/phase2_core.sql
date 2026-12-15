begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
  ('00000000-0000-0000-0000-000000000001', 'one@example.test', 'authenticated', 'authenticated', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'two@example.test', 'authenticated', 'authenticated', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'three@example.test', 'authenticated', 'authenticated', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'four@example.test', 'authenticated', 'authenticated', now(), now(), now());

create temporary table test_invitations (name text primary key, invitation_id uuid, invitation_token text);
grant all on test_invitations to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'One');
insert into test_invitations select 'first', invitation_id, invitation_token from public.create_couple_invitation();
select is((select char_length(invitation_token) from test_invitations where name = 'first'), 6, 'invitation contains six random alphanumeric characters');
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'first')), 'invalid', 'creator cannot accept own invitation');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Two');
select is((select count(*) from public.profiles), 1::bigint, 'profile reads are isolated');
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'first')), 'accepted', 'partner accepts invitation');
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'first')), 'invalid', 'invitation cannot be accepted twice');
select is((select count(*) from public.couples), 0::bigint, 'acceptance alone does not bind');
select throws_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select invitation_id from test_invitations where name = 'first')), 'P0001', 'invitation cannot be confirmed', 'recipient cannot confirm');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.pending_couple_invitations()), 1::bigint, 'creator sees accepted invitation');
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select invitation_id from test_invitations where name = 'first')), 'creator confirms relationship');
select is((select count(*) from public.couples), 1::bigint, 'creator sees active couple');
select throws_ok('select public.create_couple_invitation()', 'P0001', 'already in an active couple', 'bound user cannot invite');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is((select count(*) from public.couples), 0::bigint, 'unrelated user cannot see couple');
select is((select count(*) from public.profiles), 0::bigint, 'unrelated user cannot see profiles');
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Three');
insert into test_invitations select 'second', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Four');
select is(public.accept_couple_invitation((select invitation_token from test_invitations where name = 'second')), 'accepted', 'second couple accepts');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select invitation_id from test_invitations where name = 'second')), 'second couple confirms');
select is((select count(*) from public.couples), 1::bigint, 'unrelated couples remain isolated');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select lives_ok('select public.unbind_couple()', 'either partner may unbind');
select is((select count(*) from public.couples), 0::bigint, 'unbinding immediately revokes access');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.couples), 0::bigint, 'former partner also loses access');

select * from finish();
rollback;

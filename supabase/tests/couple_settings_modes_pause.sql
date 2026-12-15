begin;
create extension if not exists pgtap with schema extensions;
select plan(58);

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000041', 'a1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000042', 'a2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000043', 'b1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000044', 'b2@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table fixtures (key text primary key, id uuid, token text);
grant all on fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
insert into public.profiles values (auth.uid(), 'A1', now(), now());
insert into fixtures select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
insert into public.profiles values (auth.uid(), 'A2', now(), now());
select is(public.accept_couple_invitation((select token from fixtures where key = 'a')), 'accepted', 'partner A2 accepts invitation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from fixtures where key = 'a')), 'partner A1 confirms couple');
select lives_ok(
  $$select public.update_couple_settings('The Roses', '2020-02-29', '2000-02-29', 'lavender', 'Beloved', 'Planner')$$,
  'active member saves validated shared and personal settings'
);
select is((select couple_name from public.get_couple_settings()), 'The Roses', 'couple name is persisted');
select is((select nickname_for_partner from public.get_couple_settings()), 'Beloved', 'personal nickname is persisted');
select is((select role_label from public.get_couple_settings()), 'Planner', 'personal role label is persisted');
select throws_ok(
  $$select public.update_couple_settings('  ', null, null, 'lavender', null, null)$$,
  'P0001', 'invalid couple settings', 'blank couple name is rejected'
);
select throws_ok(
  $$select public.update_couple_settings('Name', null, null, 'unsupported', null, null)$$,
  'P0001', 'invalid couple settings', 'unknown theme is rejected'
);
select lives_ok(
  $$select public.update_couple_settings('The Roses', null, null, 'lavender', 'Beloved', 'Planner')$$,
  'nullable dates can be cleared'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
insert into public.profiles values (auth.uid(), 'B1', now(), now());
insert into fixtures select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000044', true);
insert into public.profiles values (auth.uid(), 'B2', now(), now());
select is(public.accept_couple_invitation((select token from fixtures where key = 'b')), 'accepted', 'partner B2 accepts invitation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from fixtures where key = 'b')), 'partner B1 confirms couple');
select is((select couple_name from public.get_couple_settings()), 'Our space', 'couple B settings are isolated');
select lives_ok(
  $$select public.update_couple_settings('Couple B', null, null, 'rose', null, null)$$,
  'second couple can update its own settings'
);
select is((select couple_name from public.get_couple_settings()), 'Couple B', 'couple B settings are persisted independently');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select throws_ok(
  $$select public.propose_couple_modes(array['adult'], null, null)$$,
  'P0001', 'invalid mode configuration', 'adult mode is rejected by backend'
);
select throws_ok(
  $$select public.propose_couple_modes(array['princess','prince'], auth.uid(), null)$$,
  'P0001', 'invalid mode configuration', 'mutually exclusive roles are rejected'
);
select throws_ok(
  $$select public.propose_couple_modes(array['princess','equal'], auth.uid(), null)$$,
  'P0001', 'invalid mode configuration', 'equal and directional permission modes are incompatible'
);
select throws_ok(
  $$select public.propose_couple_modes(array['princess'], '00000000-0000-0000-0000-000000000043', null)$$,
  'P0001', 'permission lead must be a couple member', 'foreign user cannot be assigned game role'
);
insert into fixtures(key, id) values ('mode', public.propose_couple_modes(array['mission','princess'], auth.uid(), null));
select throws_ok(
  format('select public.decide_couple_modes(%L::uuid, true)', (select id from fixtures where key = 'mode')),
  'P0001', 'proposal cannot be decided', 'proposer cannot self-approve'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok(format('select public.decide_couple_modes(%L::uuid, true)', (select id from fixtures where key = 'mode')), 'other partner approves mode proposal');
select is((select couple_name from public.get_couple_settings()), 'The Roses', 'partner A2 sees shared couple settings');
select is((select nickname_for_partner from public.get_couple_settings()), null, 'partner-specific nickname remains private');
select ok((select count(*) > 0 from public.my_couple_activity()), 'couple member can inspect scoped activity history');
select is((select active_modes from public.couples where id = (select id from public.my_couple())), array['mission','princess']::text[], 'approved modes are active');
select is((select permission_lead from public.couples where id = (select id from public.my_couple())), '00000000-0000-0000-0000-000000000041'::uuid, 'permission lead is server-validated couple member');
select is(public.can_perform_couple_action('mission.create'), true, 'both partners can create missions in a role mode');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select is(public.can_perform_couple_action('mission.create'), true, 'designated lead can publish mission when mission mode is active');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select is(public.can_perform_couple_action('mission.submit'), true, 'member can submit mission');
select is(public.can_perform_couple_action('unrelated.action'), false, 'unknown capability fails closed');
select throws_ok(
  format('select public.decide_couple_modes(%L::uuid, true)', (select id from fixtures where key = 'mode')),
  'P0001', 'proposal cannot be decided', 'completed proposal cannot be replayed'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
insert into fixtures(key, id) values ('reject', public.propose_couple_modes(array['sweet'], null, null));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok(format('select public.decide_couple_modes(%L::uuid, false)', (select id from fixtures where key = 'reject')), 'partner can reject a mode proposal');
select is((select active_modes from public.couples where id = (select id from public.my_couple())), array['mission','princess']::text[], 'rejected proposal does not change modes');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select lives_ok($$select public.pause_couple_game('Taking a break')$$, 'member can pause own participation');
select is((select game_paused from public.my_couple_game_state()), true, 'pause is reflected in personal state');
select is((select pause_reason from public.my_couple_game_state()), 'Taking a break', 'pause reason is retained for its owner');
select is(public.can_perform_couple_action('mission.submit'), true, 'pause does not block submitting already-started work');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select throws_ok('select public.propose_couple_game_resume()', 'P0001', 'your participation is not paused', 'unpaused partner cannot propose own resume');
select is((select pause_reason from public.my_couple_game_state()), null, 'partner cannot read personal pause reason');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
insert into fixtures(key, id) values ('resume', public.propose_couple_game_resume());
select throws_ok(
  'select public.propose_couple_game_resume()',
  'P0001', 'resume proposal already pending', 'duplicate pending resume proposal is rejected'
);
select throws_ok(
  format('select public.decide_couple_game_resume(%L::uuid, true)', (select id from fixtures where key = 'resume')),
  'P0001', 'resume proposal cannot be decided', 'resume proposer cannot self-approve'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok(format('select public.decide_couple_game_resume(%L::uuid, true)', (select id from fixtures where key = 'resume')), 'partner approves resume');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select is((select my_paused from public.my_couple_game_state()), false, 'resume clears only proposer pause');
select is((select partner_paused from public.my_couple_game_state()), false, 'resume preserves partner participation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok('select public.pause_couple_game(null)', 'other member independently pauses');
select is((select game_paused from public.my_couple_game_state()), true, 'effective game remains paused while either member pauses');
select is(public.can_perform_couple_action('mission.submit'), true, 'partner pause does not block submission of already-started work');
insert into fixtures(key, id) values ('resume2', public.propose_couple_game_resume());
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select lives_ok(
  format('select public.decide_couple_game_resume(%L::uuid, false)', (select id from fixtures where key = 'resume2')),
  'partner can reject a resume proposal'
);
select is((select game_paused from public.my_couple_game_state()), true, 'rejected resume leaves participation paused');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
insert into fixtures(key, id) values ('cancel_resume', public.propose_couple_game_resume());
select lives_ok(
  format('select public.cancel_couple_game_resume(%L::uuid)', (select id from fixtures where key = 'cancel_resume')),
  'proposer can cancel resume request'
);
select is((select state from public.my_couple_resume_proposals() where id = (select id from fixtures where key = 'cancel_resume')), 'cancelled', 'cancelled resume request remains in history');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
select is((select game_paused from public.my_couple_game_state()), false, 'unrelated couple cannot see pause state');
select is(public.can_perform_couple_action('mission.submit'), false, 'unrelated couple receives no game capability');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok('select public.unbind_couple()', 'member can independently unbind');
select is((select count(*) from public.get_couple_settings()), 0::bigint, 'unbinding revokes settings access');
select is((select count(*) from public.my_couple_game_state()), 0::bigint, 'unbinding revokes pause state');
select is((select count(*) from public.my_mode_proposals()), 0::bigint, 'unbinding revokes mode proposal access');
select throws_ok(
  $$select public.update_couple_settings('Former', null, null, 'rose', null, null)$$,
  'P0001', 'active couple required', 'former member cannot modify shared settings'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
select is((select couple_name from public.get_couple_settings()), 'Couple B', 'unbinding couple A does not alter couple B');

select * from finish();
rollback;

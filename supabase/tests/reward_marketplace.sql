begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000041', 'r1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000042', 'r2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000043', 'r3@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000044', 'r4@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table reward_fixtures (key text primary key, id uuid, token text);
grant all on reward_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
insert into public.profiles values (auth.uid(), 'R1', now(), now());
insert into reward_fixtures select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
insert into public.profiles values (auth.uid(), 'R2', now(), now());
select public.accept_couple_invitation((select token from reward_fixtures where key = 'a'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
insert into reward_fixtures(key, id)
select 'couple_a', public.confirm_couple_invitation((select id from reward_fixtures where key = 'a'));
insert into reward_fixtures(key, id)
select 'mode_a', public.propose_couple_modes(array['mission','princess'], auth.uid(), null);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select public.decide_couple_modes((select id from reward_fixtures where key = 'mode_a'), true);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
insert into public.profiles values (auth.uid(), 'R3', now(), now());
insert into reward_fixtures select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000044', true);
insert into public.profiles values (auth.uid(), 'R4', now(), now());
select public.accept_couple_invitation((select token from reward_fixtures where key = 'b'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
insert into reward_fixtures(key, id)
select 'couple_b', public.confirm_couple_invitation((select id from reward_fixtures where key = 'b'));

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select is((select count(*) from public.reward_templates), 60::bigint, 'all 60 shared reward templates are visible');
select is(
  (select count(*) from public.reward_templates
   where not (
     name_i18n ?& array['zh-CN','en','zh-TW','ms']
     and description_i18n ?& array['zh-CN','en','zh-TW','ms']
     and consent_requirements_i18n ?& array['zh-CN','en','zh-TW','ms']
   )),
  0::bigint, 'all template copy is provided in the four supported languages'
);
select is(public.can_perform_couple_action('reward.create'), true, 'designated permission lead can create rewards');
select is(public.can_perform_couple_action('reward.manage'), true, 'designated permission lead can manage rewards');
select is(public.can_perform_couple_action('reward.redeem'), true, 'existing action guard retains the reward redemption capability for future slices');
select throws_ok(
  $$insert into public.reward_templates default values$$,
  '42501', 'permission denied for table reward_templates',
  'clients cannot insert or publish global templates'
);
select throws_ok(
  $$insert into public.couple_rewards default values$$,
  '42501', 'permission denied for table couple_rewards',
  'clients cannot directly create couple rewards'
);
insert into reward_fixtures(key, id)
select 'imported', public.import_reward_template('hug_invite', 'en', '00000000-0000-0000-0000-000000000042');
select is(
  (select name from public.couple_rewards where id = (select id from reward_fixtures where key = 'imported')),
  'Hug invitation', 'template imports use the selected locale'
);
select is(
  (select is_enabled from public.couple_rewards where id = (select id from reward_fixtures where key = 'imported')),
  false, 'template imports remain disabled drafts'
);
select is(
  (select requires_consent from public.couple_rewards where id = (select id from reward_fixtures where key = 'imported')),
  true, 'template import preserves consent requirements'
);
select lives_ok(
  $$select public.update_couple_reward(
    (select id from reward_fixtures where key = 'imported'),
    'Edited invitation', 'A mutually agreed description.', 'custom_rewards', 'heart', 600,
    null, true, 'common', null, null, '', 'Discuss timing first.', true,
    'Either partner may decline without pressure.', '00000000-0000-0000-0000-000000000042'
  )$$,
  'manager can edit an imported draft before enabling it'
);
select is(
  (select name from public.couple_rewards where id = (select id from reward_fixtures where key = 'imported')),
  'Edited invitation', 'draft edits persist'
);
select lives_ok(
  $$select public.set_couple_reward_enabled((select id from reward_fixtures where key = 'imported'), true)$$,
  'manager can explicitly enable a draft'
);
select is(
  (select is_enabled from public.couple_rewards where id = (select id from reward_fixtures where key = 'imported')),
  true, 'explicit enablement is persisted'
);
select throws_ok(
  $$select public.create_couple_reward(
    null, 'Invalid invitation', '', 'custom_rewards', 'heart', 100, null, true,
    'common', null, null, '', '', true, '', '00000000-0000-0000-0000-000000000042'
  )$$,
  'P0001', 'invalid reward details', 'consent-required reward must state consent terms'
);
select throws_ok(
  $$select public.create_couple_reward(
    null, 'Invalid stock', '', 'custom_rewards', 'heart', 100, null, false,
    'common', null, null, '', '', false, '', '00000000-0000-0000-0000-000000000042'
  )$$,
  'P0001', 'invalid reward details', 'finite stock must include a quantity'
);
insert into reward_fixtures(key, id)
select 'custom', public.create_couple_reward(
  null, 'Custom invitation', 'A voluntary shared activity.', 'custom_rewards', 'sparkles', 300,
  2, false, 'rare', current_date, current_date + 14, '', 'Agree on a time together.', true,
  'Either partner may decline.', '00000000-0000-0000-0000-000000000042'
);
select is(
  (select is_enabled from public.couple_rewards where id = (select id from reward_fixtures where key = 'custom')),
  false, 'custom rewards are created disabled'
);
insert into reward_fixtures(key, id)
select 'duplicate', public.duplicate_couple_reward((select id from reward_fixtures where key = 'custom'), 'Custom copy');
select is(
  (select is_enabled from public.couple_rewards where id = (select id from reward_fixtures where key = 'duplicate')),
  false, 'duplicate is created disabled'
);
select is(
  (select source_template_id from public.couple_rewards where id = (select id from reward_fixtures where key = 'duplicate')),
  null, 'custom duplicate does not acquire a template source'
);
select lives_ok(
  $$select public.archive_couple_reward((select id from reward_fixtures where key = 'duplicate'))$$,
  'manager can archive a reward'
);
select is(
  (select is_enabled from public.couple_rewards where id = (select id from reward_fixtures where key = 'duplicate')),
  false, 'archiving also disables the reward'
);
select ok(
  (select archived_at is not null from public.couple_rewards where id = (select id from reward_fixtures where key = 'duplicate')),
  'archive timestamp is retained'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select is(public.can_perform_couple_action('reward.create'), true, 'other partner can create rewards in a role mode');
select is(public.can_perform_couple_action('reward.manage'), true, 'other partner can manage rewards in a role mode');
select is((select count(*) from public.couple_rewards), 3::bigint, 'non-lead can read rewards for their active couple');
insert into reward_fixtures(key, id)
select 'other_custom', public.create_couple_reward(
  null, 'Mutual invitation', 'A voluntary shared activity.', 'custom_rewards', 'heart', 100,
  null, true, 'common', null, null, '', '', true, 'Either partner may decline.',
  '00000000-0000-0000-0000-000000000041'
);
select ok((select id is not null from reward_fixtures where key = 'other_custom'),
  'other partner can create a reward');
select lives_ok(
  $$select public.update_couple_reward(
    (select id from reward_fixtures where key = 'other_custom'),
    'Mutual edit', '', 'custom_rewards', 'heart', 100, null, true, 'common',
    null, null, '', '', true, 'Ask first.', '00000000-0000-0000-0000-000000000041'
  )$$,
  'other partner can manage a reward'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
select is((select count(*) from public.couple_rewards), 0::bigint, 'other couple cannot read reward records');
select is(public.can_perform_couple_action('reward.create'), false, 'couple without an approved game mode cannot create rewards');
select throws_ok(
  $$select public.create_couple_reward(
    null, 'Cross-couple attempt', '', 'custom_rewards', 'heart', 100, null, true,
    'common', null, null, '', '', true, 'Ask first.', '00000000-0000-0000-0000-000000000044'
  )$$,
  'P0001', 'reward operation is not permitted', 'couple without an approved game mode cannot create rewards'
);

insert into reward_fixtures(key, id)
select 'mode_b', public.propose_couple_modes(array['mission'], null, null);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000044', true);
select public.decide_couple_modes((select id from reward_fixtures where key = 'mode_b'), true);
select is(public.can_perform_couple_action('reward.create'), true, 'both members may manage rewards when no permission lead is assigned');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000043', true);
select is(public.can_perform_couple_action('reward.create'), true, 'approved Mission mode enables reward management in couple B');
insert into reward_fixtures(key, id)
select 'b_reward', public.create_couple_reward(
  null, 'Couple B reward', 'A private couple B invitation.', 'custom_rewards', 'heart', 100,
  null, true, 'common', null, null, '', '', true, 'Ask first.',
  '00000000-0000-0000-0000-000000000044'
);
select is((select count(*) from public.couple_rewards), 1::bigint, 'couple B can read only its own reward');
select throws_ok(
  $$select public.duplicate_couple_reward((select id from reward_fixtures where key = 'custom'), 'Foreign copy')$$,
  'P0001', 'reward unavailable', 'member cannot duplicate another couple reward'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000041', true);
select public.pause_couple_game('Taking a break');
select is(public.can_perform_couple_action('reward.create'), false, 'pause disables reward creation for both partners');
select throws_ok(
  $$select public.create_couple_reward(
    null, 'Paused attempt', '', 'custom_rewards', 'heart', 100, null, true,
    'common', null, null, '', '', true, 'Ask first.', '00000000-0000-0000-0000-000000000042'
  )$$,
  'P0001', 'reward operation is not permitted', 'pause blocks reward creation server-side'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000042', true);
select lives_ok('select public.unbind_couple()', 'member can independently unbind');
select is((select count(*) from public.couple_rewards), 0::bigint, 'former member loses reward record access');
select throws_ok(
  $$select public.import_reward_template('hug_invite', 'en', '00000000-0000-0000-0000-000000000042')$$,
  'P0001', 'active couple required', 'former member cannot import reward templates'
);
select * from finish();
rollback;

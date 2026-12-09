begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000051', 'm1@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000052', 'm2@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000053', 'm3@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000054', 'm4@example.test', 'authenticated', 'authenticated', now(), now(), now());
create temporary table fixtures (key text primary key, id uuid, token text);
grant all on fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
insert into public.profiles values (auth.uid(), 'M1', now(), now());
insert into fixtures select 'a', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
insert into public.profiles values (auth.uid(), 'M2', now(), now());
select is(public.accept_couple_invitation((select token from fixtures where key = 'a')), 'accepted', 'M2 accepts Couple A invitation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from fixtures where key = 'a')), 'M1 confirms Couple A');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000053', true);
insert into public.profiles values (auth.uid(), 'M3', now(), now());
insert into fixtures select 'b', invitation_id, invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000054', true);
insert into public.profiles values (auth.uid(), 'M4', now(), now());
select is(public.accept_couple_invitation((select token from fixtures where key = 'b')), 'accepted', 'M4 accepts Couple B invitation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000053', true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from fixtures where key = 'b')), 'M3 confirms Couple B');
select is((select count(*) from public.mission_templates where enabled), 30::bigint, 'starter mission template library has 30 entries');
select throws_ok(
  'select public.expire_overdue_mission_tasks()',
  'P0001', 'mission expiration is not permitted',
  'couple without Mission mode cannot expire tasks'
);
select throws_ok(
  $$select public.create_mission_task('00000000-0000-0000-0000-000000000054', 'Unauthorized', '', 'one_time', 'normal', null, 'normal', current_date, current_date + 1, 0, 0, '', '[]', '[{"key":"quality","label":"Quality","weight":100}]')$$,
  'P0001', 'mission creation is not permitted', 'mission creation requires an approved mission mode'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
insert into fixtures(key, id) values ('mode', public.propose_couple_modes(array['mission'], null, null));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(format('select public.decide_couple_modes(%L::uuid, true)', (select id from fixtures where key = 'mode')), 'Couple A mutually enables Mission mode');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
insert into fixtures(key, id) values (
  'task',
  public.create_mission_task(
    '00000000-0000-0000-0000-000000000052',
    'Prepare breakfast',
    'Make a breakfast we both enjoy.',
    'household',
    'normal',
    null,
    'high',
    current_date,
    current_date + 3,
    20,
    10,
    'Check dietary preferences first.',
    '["Confirm the menu"]'::jsonb,
    '[{"key":"quality","label":"Quality","weight":60},{"key":"effort","label":"Effort","weight":40}]'::jsonb
  )
);
select ok((select id is not null from fixtures where key = 'task'), 'creator receives persisted task identifier');
select throws_ok(
  $$select public.create_mission_task('00000000-0000-0000-0000-000000000052', 'Bad weights', '', 'one_time', 'normal', null, 'normal', current_date, current_date + 1, 0, 0, '', '[]', '[{"key":"quality","label":"Quality","weight":90}]')$$,
  'P0001', 'rating weights must total 100', 'rating criteria weights must total 100'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select is((select count(*) from public.mission_tasks where id = (select id from fixtures where key = 'task')), 0::bigint, 'assignee cannot read unpublished draft');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'publish', '{}'),
  'creator publishes task'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select is((select count(*) from public.mission_tasks where id = (select id from fixtures where key = 'task')), 1::bigint, 'assignee can read published task');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'accept', '{}'),
  'P0001', 'mission cannot be accepted', 'creator cannot accept own assignment'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'accept', '{}'),
  'assigned partner accepts task'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'start', '{}'),
  'assigned partner starts accepted task'
);
select throws_ok(
  format('update public.mission_tasks set status = %L where id = %L::uuid', 'completed', (select id from fixtures where key = 'task')),
  '42501', 'permission denied for table mission_tasks', 'client cannot directly update task status'
);
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'submit', '{"notes":""}'),
  'P0001', 'complete every checklist item before submitting', 'unchecked checklist prevents submission'
);
insert into fixtures(key, id) select 'checklist', id from public.mission_checklist_items where task_id = (select id from fixtures where key = 'task');
select lives_ok(
  format('select public.set_mission_checklist_item(%L::uuid, %L::uuid, true)', (select id from fixtures where key = 'task'), (select id from fixtures where key = 'checklist')),
  'assignee completes checklist item'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'submit', '{"notes":"Breakfast is ready."}'),
  'assignee submits completion notes'
);
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'review', '{"decision":"approve","scores":{"quality":90,"effort":100}}'),
  'P0001', 'mission cannot be reviewed', 'assignee cannot review own submission'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'review', '{"decision":"request_revision","feedback":"Please add the agreed fruit."}'),
  'creator requests a revision with feedback'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'task')), 'revision_requested', 'revision request advances state');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'resubmit', '{"notes":"Added the agreed fruit."}'),
  'assignee resubmits after revision request'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'review', '{"decision":"approve","feedback":"Thoughtful work.","scores":{"quality":90,"effort":100},"bonus_awarded":10}'),
  'creator rates and approves resubmission'
);
select is((select overall_score from public.mission_task_reviews where task_id = (select id from fixtures where key = 'task') and decision = 'approve'), 94::smallint, 'server calculates weighted rating');
select is((select grade from public.mission_task_reviews where task_id = (select id from fixtures where key = 'task') and decision = 'approve'), 'S', 'server assigns rating grade');
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'review', '{"decision":"approve","scores":{"quality":90,"effort":100}}'),
  'P0001', 'mission cannot be reviewed', 'completed review cannot be replayed'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'dispute', '{"reason":"Please explain the timing score."}'),
  'assignee can dispute a review'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'task')), 'disputed', 'dispute pauses completion');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'resolve_dispute', '{"decision":"request_revision","resolution":"Please clarify the completion notes."}'),
  'creator resolves dispute with revision'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'resubmit', '{"notes":"Clarified completion notes."}'),
  'assignee resubmits after dispute resolution'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'review', '{"decision":"approve","scores":{"quality":100,"effort":100}}'),
  'creator reviews final submission'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'complete', '{}'),
  'creator completes reviewed task'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'task')), 'completed', 'completed state persists');
select ok((select count(*) >= 12 from public.mission_task_history where task_id = (select id from fixtures where key = 'task')), 'task history records lifecycle transitions');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000053', true);
select is((select count(*) from public.mission_tasks where id = (select id from fixtures where key = 'task')), 0::bigint, 'unrelated couple cannot read task');
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'task'), 'cancel', '{}'),
  'P0001', 'mission task not found', 'unrelated couple cannot change task state'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
insert into fixtures(key, id) values (
  'declined_task',
  public.create_mission_task(
    '00000000-0000-0000-0000-000000000052', 'Optional walk', '', 'care', 'easy', null,
    'normal', current_date, current_date + 3, 0, 0, '', '[]'::jsonb,
    '[{"key":"comfort","label":"Comfort","weight":100}]'::jsonb
  )
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'declined_task'), 'publish', '{}'),
  'creator publishes second task'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok('select public.pause_couple_game(null)', 'assignee pauses own participation');
select throws_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'declined_task'), 'accept', '{}'),
  'P0001', 'mission cannot be accepted', 'paused assignee cannot accept new task'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'declined_task'), 'decline', '{"reason":"Not comfortable this week."}'),
  'declining remains available while paused'
);
insert into fixtures(key, id) values ('resume', public.propose_couple_game_resume());
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(format('select public.decide_couple_game_resume(%L::uuid, true)', (select id from fixtures where key = 'resume')), 'partner approves participation resume');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
insert into fixtures(key, id) values (
  'extension_task',
  public.create_mission_task(
    '00000000-0000-0000-0000-000000000052', 'Plan a date', '', 'date', 'normal', null,
    'high', current_date, current_date + 3, 0, 0, '', '[]'::jsonb,
    '[{"key":"planning","label":"Planning","weight":100}]'::jsonb
  )
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'publish', '{}'),
  'creator publishes extension task'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'accept', '{}'),
  'assignee accepts extension task'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'start', '{}'),
  'assignee starts extension task'
);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'request_extension', jsonb_build_object('proposed_due_on', current_date + 7, 'reason', 'Work schedule changed.')::text),
  'assignee requests a deadline extension'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'extension_task')), 'extension_requested', 'extension request advances task state');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000051', true);
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'approve_extension', '{}'),
  'creator approves extension'
);
select is((select due_on from public.mission_tasks where id = (select id from fixtures where key = 'extension_task')), current_date + 7, 'approved extension updates due date');
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'pause', '{}'),
  'creator pauses task'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'extension_task')), 'paused', 'paused task state persists');
select lives_ok(
  format('select public.transition_mission_task(%L::uuid, %L, %L::jsonb)', (select id from fixtures where key = 'extension_task'), 'resume', '{}'),
  'creator resumes paused task'
);
select is((select status from public.mission_tasks where id = (select id from fixtures where key = 'extension_task')), 'in_progress', 'resume restores prior task state');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000052', true);
select lives_ok('select public.unbind_couple()', 'member can unbind after completing mission workflow');
select is((select count(*) from public.mission_tasks where couple_id = (select id from fixtures where key = 'a')), 0::bigint, 'former member cannot read prior couple tasks');

select * from finish();
rollback;

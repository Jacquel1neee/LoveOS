begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000d1','rpbd1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000d2','rpbd2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000d3','rpbd3@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000d4','rpbd4@example.test','authenticated','authenticated',now(),now(),now());
create temporary table repair_program_fixtures(key text primary key,id uuid,token text);
grant all on repair_program_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
insert into public.profiles values(auth.uid(),'RPB1',now(),now());
insert into repair_program_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
insert into public.profiles values(auth.uid(),'RPB2',now(),now());
select public.accept_couple_invitation((select token from repair_program_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select public.confirm_couple_invitation((select id from repair_program_fixtures where key='a'));
insert into repair_program_fixtures(key,id)
values('mode',public.propose_couple_modes(array['mission'],null,null));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select public.decide_couple_modes((select id from repair_program_fixtures where key='mode'),true);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
insert into repair_program_fixtures(key,id)
values('session',public.create_repair_session(
 'Communication misunderstanding','We want to rebuild communication safely.','Tonight'
));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select public.decide_repair_session((select id from repair_program_fixtures where key='session'),'accepted');

select is((select count(*) from public.repair_program_templates),7::bigint,'seven predefined repair programs are available');
select is((select count(*) from public.repair_task_templates),60::bigint,'60 meaningful repair task templates are available');

insert into repair_program_fixtures(key,id)
values('program',public.create_repair_program(
 (select id from repair_program_fixtures where key='session'),
 'communication_21','21-Day Communication Improvement','Practice listening and sharing.','Reduce misunderstanding.',current_date,21
));
select lives_ok(
 format('select public.approve_repair_program(%L::uuid,false)',(select id from repair_program_fixtures where key='program')),
 'partner A approves repair program'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select lives_ok(
 format('select public.approve_repair_program(%L::uuid,false)',(select id from repair_program_fixtures where key='program')),
 'partner B approves repair program'
);
select is(
 (select state from public.repair_program_instances where id=(select id from repair_program_fixtures where key='program')),
 'active','mutual program approvals activate it'
);

insert into repair_program_fixtures(key,id)
values('activity',public.create_repair_activity(
 (select id from repair_program_fixtures where key='session'),
 (select id from repair_program_fixtures where key='program'),
 'repair_template_1','Ten minutes of listening','Listen without interruption.',1,15,'What felt safe or difficult?'
));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select lives_ok(
 format('select public.approve_repair_activity(%L::uuid)',(select id from repair_program_fixtures where key='activity')),
 'first partner approves repair activity'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select lives_ok(
 format('select public.approve_repair_activity(%L::uuid)',(select id from repair_program_fixtures where key='activity')),
 'second partner approves repair activity'
);
select is(
 (select state from public.repair_activities where id=(select id from repair_program_fixtures where key='activity')),
 'active','mutual activity approvals activate it'
);
insert into repair_program_fixtures(key,id)
select 'mission',public.create_repair_activity_mission((select id from repair_program_fixtures where key='activity'));
select is(
 (select mission_task_id is not null from public.repair_activities where id=(select id from repair_program_fixtures where key='activity')),
 true,'mutually approved activity creates an existing mission task'
);
select lives_ok(
 format($$select public.save_repair_reflection(%L::uuid,'I felt heard and understood.',true)$$,(select id from repair_program_fixtures where key='activity')),
 'participant saves an optional reflection'
);
select lives_ok(
 format('select public.update_repair_activity_state(%L::uuid,''paused'')',(select id from repair_program_fixtures where key='activity')),
 'participant can pause repair activity'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d3',true);
insert into public.profiles values(auth.uid(),'RPB3',now(),now());
insert into repair_program_fixtures select 'b',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d4',true);
insert into public.profiles values(auth.uid(),'RPB4',now(),now());
select public.accept_couple_invitation((select token from repair_program_fixtures where key='b'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d3',true);
select public.confirm_couple_invitation((select id from repair_program_fixtures where key='b'));
select is((select count(*) from public.repair_program_instances),0::bigint,'other couple cannot read repair programs');
select throws_ok(
 format('select public.approve_repair_program(%L::uuid,false)',(select id from repair_program_fixtures where key='program')),
 'P0001','repair program cannot be decided','cross-couple member cannot approve repair program'
);
select throws_ok(
 $$insert into public.repair_program_instances default values$$,
 '42501','permission denied for table repair_program_instances',
 'authenticated clients cannot directly write repair programs'
);

select * from finish();
rollback;

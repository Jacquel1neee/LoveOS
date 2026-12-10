begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000e1','ai1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000e2','ai2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000e3','ai3@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000e4','ai4@example.test','authenticated','authenticated',now(),now(),now());
create temporary table ai_fixtures(key text primary key,id uuid,token text);
grant all on ai_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
insert into public.profiles values(auth.uid(),'AI1',now(),now());
insert into ai_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
insert into public.profiles values(auth.uid(),'AI2',now(),now());
select public.accept_couple_invitation((select token from ai_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
select public.confirm_couple_invitation((select id from ai_fixtures where key='a'));

insert into ai_fixtures(key,id)
values('session',public.create_repair_session(
 'Communication scheduling','We disagree on scheduling.','Tonight','communication'
));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.decide_repair_session((select id from ai_fixtures where key='session'),'accepted');
select lives_ok(
 format($$select public.save_repair_perspective(%L::uuid,'A misunderstanding.','I feel hurt.','I need clarity.','Clear communication.','Please understand.','I can listen.','A calm conversation.',true)$$,(select id from ai_fixtures where key='session')),
 'partner saves shared perspective'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
select lives_ok(
 format($$select public.save_repair_perspective(%L::uuid,'A scheduling disagreement.','I feel worried.','I need time.','A clear plan.','Please understand.','I can adjust.','A shared schedule.',true)$$,(select id from ai_fixtures where key='session')),
 'initiator saves shared perspective'
);

insert into ai_fixtures(key,id)
values('request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'ollama-local','qwen3:4b',
 '10000000-0000-0000-0000-0000000000e1'
));
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 'awaiting_consent','AI request starts awaiting consent'
);
select throws_ok(
 format($$select public.reserve_ai_mediation_quota(%L::uuid)$$,(select id from ai_fixtures where key='request')),
 'P0001','both partners must consent','single consent cannot start processing'
);
select lives_ok(
 format('select public.grant_ai_mediation_consent(%L::uuid)',(select id from ai_fixtures where key='request')),
 'initiator grants AI consent'
);
select throws_ok(
 format($$select public.reserve_ai_mediation_quota(%L::uuid)$$,(select id from ai_fixtures where key='request')),
 'P0001','both partners must consent','missing partner consent remains blocked'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select lives_ok(
 format('select public.grant_ai_mediation_consent(%L::uuid)',(select id from ai_fixtures where key='request')),
 'partner grants AI consent'
);
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 'authorized','both consents authorize request'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
select is(public.reserve_ai_mediation_quota((select id from ai_fixtures where key='request')),true,'quota reserve starts processing');
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 'processing','authorized request enters processing'
);
select lives_ok(
 format($$select public.publish_ai_mediation_result(%L::uuid,'{"neutral_summary":"Synthetic neutral summary","partner_a_perspective":"","partner_b_perspective":"","possible_misunderstandings":[],"partner_a_needs":[],"partner_b_needs":[],"shared_needs":[],"communication_suggestions":[],"conversation_starters":[],"suggested_apology":"","repair_tasks":[],"shared_improvement_plan":[],"follow_up_questions":[],"safety_concerns":[],"limitations":[]}'::jsonb)$$,(select id from ai_fixtures where key='request')),
 'valid bounded structured result is published'
);
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 'completed','AI request completes'
);

insert into ai_fixtures(key,id)
values('withdraw_request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'ollama-local','qwen3:4b',
 '10000000-0000-0000-0000-0000000000e2'
));
select lives_ok(
 format($$select public.withdraw_repair_perspective(%L::uuid)$$,(select id from ai_fixtures where key='session')),
 'withdrawing perspective invalidates AI snapshot requests'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select lives_ok(
 format('select public.withdraw_ai_mediation_consent(%L::uuid)',(select id from ai_fixtures where key='withdraw_request')),
 'participant can withdraw consent'
);
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='withdraw_request')),
 'consent_withdrawn','withdrawal state is recorded'
);

select throws_ok(
 $$insert into public.ai_mediation_requests default values$$,
 '42501','permission denied for table ai_mediation_requests',
 'authenticated clients cannot directly write AI requests'
);

select * from finish();
rollback;

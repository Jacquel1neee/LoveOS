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
values('mode',public.propose_couple_modes(array['mission'],null,null));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.decide_couple_modes((select id from ai_fixtures where key='mode'),true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);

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
values('plan',public.create_repair_improvement_plan(
 (select id from ai_fixtures where key='session'),
 'Shared communication plan',
 '["Discuss schedules","Use clear updates"]'::jsonb,
 7
));
insert into ai_fixtures(key,id)
values('suggestion',public.create_repair_ai_suggestion(
 (select id from ai_fixtures where key='request'),
 'Schedule a calm check-in','Review availability for ten minutes.',15,'both'
));
select lives_ok(
 format('select public.approve_repair_ai_suggestion(%L::uuid)',(select id from ai_fixtures where key='suggestion')),
 'partner A approves AI repair suggestion'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select lives_ok(
 format('select public.approve_repair_ai_suggestion(%L::uuid)',(select id from ai_fixtures where key='suggestion')),
 'partner B approves AI repair suggestion'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
insert into ai_fixtures(key,id)
select 'mission',public.create_repair_ai_mission((select id from ai_fixtures where key='suggestion'));
select is(
 (select mission_task_id is not null from public.repair_ai_suggestions where id=(select id from ai_fixtures where key='suggestion')),
 true,'mutually approved AI suggestion creates an existing mission'
);

select lives_ok(
 format('select public.withdraw_ai_mediation_consent(%L::uuid)',(select id from ai_fixtures where key='request')),
 'either participant can withdraw consent after publication'
);
select is(
 (select canonical_content from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 '{}'::jsonb,'consent withdrawal redacts the stored snapshot'
);
select is(
 (select result from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 null::jsonb,'consent withdrawal redacts the stored result'
);
select is(
 (select count(*) from public.ai_mediation_consents where request_id=(select id from ai_fixtures where key='request') and withdrawn_at is null),
 0::bigint,'consent withdrawal invalidates both approvals'
);
select throws_ok(
 format('select public.grant_ai_mediation_consent(%L::uuid)',(select id from ai_fixtures where key='request')),
 'P0001','AI mediation consent cannot be granted','redacted requests cannot be reauthorized'
);

insert into ai_fixtures(key,id)
values('cloud_request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'cloudflare-workers-ai','synthetic-cloud-model',
 '10000000-0000-0000-0000-0000000000e4'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_request'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_request'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
select throws_ok(
 format('select public.reserve_ai_mediation_quota(%L::uuid)',(select id from ai_fixtures where key='cloud_request')),
 'P0001','local AI request required','browser cannot reserve a Cloudflare request'
);
reset role;
update public.ai_mediation_requests set state='processing' where id=(select id from ai_fixtures where key='cloud_request');
set local role authenticated;
select throws_ok(
 format($$select public.publish_ai_mediation_result(%L::uuid,'{"neutral_summary":"fabricated"}'::jsonb)$$,(select id from ai_fixtures where key='cloud_request')),
 'P0001','local AI request required','browser cannot publish a Cloudflare result'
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

insert into ai_fixtures(key,id)
values('unbind_request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'ollama-local','qwen3:4b',
 '10000000-0000-0000-0000-0000000000e3'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='unbind_request'));
select lives_ok('select public.unbind_couple()', 'partner can unbind with AI requests');
reset role;
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='unbind_request')),
 'consent_withdrawn', 'unbinding invalidates AI request'
);
select is(
 (select canonical_content from public.ai_mediation_requests where id=(select id from ai_fixtures where key='unbind_request')),
 '{}'::jsonb, 'unbinding redacts AI snapshot'
);
select is(
 (select result from public.ai_mediation_requests where id=(select id from ai_fixtures where key='request')),
 null::jsonb, 'unbinding removes retained AI results'
);
select is(
 (select count(*) from public.ai_mediation_consents where request_id=(select id from ai_fixtures where key='unbind_request') and withdrawn_at is null),
 0::bigint, 'unbinding withdraws consent'
);
select throws_ok(
 $$insert into public.ai_mediation_requests (
   session_id,couple_id,requester_user_id,provider,model,content_hash,
   canonical_content,state,idempotency_key
 ) select session_id,couple_id,requester_user_id,provider,model,content_hash,
   canonical_content,'awaiting_consent',gen_random_uuid()
 from public.ai_mediation_requests where id=(select id from ai_fixtures where key='unbind_request')$$,
 'P0001','active couple required','an unbound couple cannot create an AI snapshot'
);

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
insert into ai_fixtures(key,id) values('delete_challenge',public.prepare_account_deletion());
reset role;
insert into auth.sessions(id,user_id,created_at,updated_at)
values (
 '20000000-0000-0000-0000-0000000000e1',
 '00000000-0000-0000-0000-0000000000e1',
 clock_timestamp(),clock_timestamp()
);
set local role authenticated;
select set_config('request.jwt.claims',
 '{"sub":"00000000-0000-0000-0000-0000000000e1","session_id":"20000000-0000-0000-0000-0000000000e1","role":"authenticated"}',true);
select lives_ok(
 format('select public.delete_own_account(%L::uuid)',(select id from ai_fixtures where key='delete_challenge')),
 'reauthenticated user can delete repair, AI, and mission history'
);
reset role;
select is((select count(*) from auth.users where id='00000000-0000-0000-0000-0000000000e1'),
 0::bigint,'account with AI and mission history is deleted');

select * from finish();
rollback;

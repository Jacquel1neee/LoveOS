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
grant all on ai_fixtures to authenticated, service_role;
update private.ai_development_settings set local_inference_enabled = false where singleton;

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

select throws_ok(
 format($$select public.create_ai_mediation_request(%L::uuid,'ollama-local','qwen3:4b',gen_random_uuid())$$,(select id from ai_fixtures where key='session')),
 'P0001','local AI unavailable','local AI creation is denied when disabled'
);
select throws_ok(
 format($$select public.create_ai_mediation_request(%L::uuid,'cloudflare-workers-ai','unsupported-model',gen_random_uuid())$$,(select id from ai_fixtures where key='session')),
 'P0001','unsupported Cloudflare AI model','Cloudflare requests are restricted to the approved model'
);
reset role;
update private.ai_development_settings set local_inference_enabled = true where singleton;
set local role authenticated;
insert into ai_fixtures(key,id)
values('request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'ollama-local','qwen3:4b',
 '10000000-0000-0000-0000-0000000000e1'
));
reset role;
update private.ai_development_settings set local_inference_enabled = false where singleton;
set local role authenticated;
select throws_ok(
 format('select public.reserve_ai_mediation_quota(%L::uuid)',(select id from ai_fixtures where key='request')),
 'P0001','local AI unavailable','disabled local AI cannot reserve quota'
);
select throws_ok(
 format($$select public.publish_ai_mediation_result(%L::uuid,'{}'::jsonb)$$,(select id from ai_fixtures where key='request')),
 'P0001','local AI unavailable','disabled local AI cannot publish a result'
);
reset role;
update private.ai_development_settings set local_inference_enabled = true where singleton;
set local role authenticated;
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
 'cloudflare-workers-ai','@cf/aisingapore/gemma-sea-lion-v4-27b-it',
 '10000000-0000-0000-0000-0000000000e4'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_request'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_request'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);

insert into ai_fixtures(key,id)
values('cloud_locale_ms',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'cloudflare-workers-ai','@cf/meta/llama-3.3-70b-instruct-fp8-fast',
 '10000000-0000-0000-0000-0000000000e7','ms'
));
select is(
 (select output_locale from public.ai_mediation_requests where id=(select id from ai_fixtures where key='cloud_locale_ms')),
 'ms'::text,'the selected locale is stored with the immutable AI request'
);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_locale_ms'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_locale_ms'));
select is(
 (select count(*) from public.ai_mediation_consents
  where request_id=(select id from ai_fixtures where key='cloud_locale_ms')
    and output_locale='ms' and withdrawn_at is null),
 2::bigint,'both consent rows inherit the request output locale'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
reset role;
set local role service_role;
select throws_ok(
 format('update public.ai_mediation_requests set output_locale=''en'' where id=%L::uuid',
   (select id from ai_fixtures where key='cloud_locale_ms')),
 'P0001','AI output locale is immutable','service role cannot change the authorized output locale'
);
reset role;
set local role authenticated;
select throws_ok(
 format('select public.reserve_ai_mediation_quota(%L::uuid)',(select id from ai_fixtures where key='cloud_request')),
 'P0001','local AI request required','browser cannot reserve a Cloudflare request'
);
select throws_ok(
 format('select public.begin_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid)',
   (select id from ai_fixtures where key='cloud_request'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'),
 '42501',null,'browser cannot invoke trusted AI reservation'
);
reset role;
insert into private.beta_signup_allowlist(email)
values ('ai1@example.test'), ('ai2@example.test');
insert into auth.sessions(id,user_id,created_at,updated_at)
values ('20000000-0000-0000-0000-0000000000e2',
 '00000000-0000-0000-0000-0000000000e1',clock_timestamp(),clock_timestamp()),
 ('20000000-0000-0000-0000-0000000000e3',
 '00000000-0000-0000-0000-0000000000e2',clock_timestamp(),clock_timestamp());
set local role service_role;
select throws_ok(
 format('select public.begin_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid)',
   (select id from ai_fixtures where key='cloud_request'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-000000000099'),
 'P0001','AI request unavailable','trusted reservation rejects an invalid session'
);
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='cloud_request'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'started')::boolean,
 true,'trusted reservation starts after both exact consents'
);
select is(public.check_trusted_cloud_ai(
  (select id from ai_fixtures where key='cloud_request'),
  '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
),true,'trusted recheck confirms the current consent');
set local role authenticated;
select throws_ok(
 format($$select public.publish_ai_mediation_result(%L::uuid,'{"neutral_summary":"fabricated"}'::jsonb)$$,(select id from ai_fixtures where key='cloud_request')),
 'P0001','local AI request required','browser cannot publish a Cloudflare result'
);
select public.withdraw_ai_mediation_consent((select id from ai_fixtures where key='cloud_request'));
reset role;
set local role service_role;
select is(public.check_trusted_cloud_ai(
  (select id from ai_fixtures where key='cloud_request'),
  '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
),false,'trusted recheck rejects withdrawn consent');
select throws_ok(
 format($$select public.publish_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid,'{"neutral_summary":"result"}'::jsonb)$$,
   (select id from ai_fixtures where key='cloud_request'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'),
 'P0001','AI result unavailable','trusted publication rejects withdrawn consent'
);
reset role;
set local role authenticated;

insert into ai_fixtures(key,id)
values('cloud_success',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'cloudflare-workers-ai','@cf/aisingapore/gemma-sea-lion-v4-27b-it',
 '10000000-0000-0000-0000-0000000000e5'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_success'));
reset role;
set local role service_role;
select throws_ok(
 format('select public.begin_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid)',
   (select id from ai_fixtures where key='cloud_success'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'),
 'P0001','AI request unavailable','trusted reservation requires both consents'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_success'));
reset role;
set local role service_role;
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='cloud_success'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'started')::boolean,
 true,'a fresh request reserves quota'
);
select lives_ok(
 format($$select public.publish_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid,'{"neutral_summary":"Synthetic result"}'::jsonb)$$,
   (select id from ai_fixtures where key='cloud_success'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'),
 'service role can publish an authorized result'
);
select throws_ok(
 format('select public.begin_trusted_cloud_ai(%L::uuid,%L::uuid,%L::uuid)',
   (select id from ai_fixtures where key='cloud_success'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'),
 'P0001','AI request unavailable','a completed request cannot be reserved twice'
);
reset role;
update public.ai_mediation_requests set state='processing', updated_at=now()-interval '6 minutes'
where id=(select id from ai_fixtures where key='cloud_success');
insert into private.cloud_ai_quota_reservations(request_id,day)
values ('30000000-0000-0000-0000-0000000000e1',(now() at time zone 'UTC')::date-1);
insert into private.cloud_ai_daily_usage(day,actor_id,couple_id,reservation_count)
values (
 (now() at time zone 'UTC')::date-1,
 '00000000-0000-0000-0000-0000000000e1',
 (select couple_id from public.ai_mediation_requests where id=(select id from ai_fixtures where key='cloud_success')),
 1
);
set local role authenticated;
select throws_ok('select public.expire_stale_trusted_cloud_ai()',
 '42501',null,'client cannot invoke trusted AI cleanup');
reset role;
set local role service_role;
select throws_ok('select * from private.cloud_ai_quota_reservations',
 '42501',null,'service role cannot directly alter quota reservations');
select throws_ok('select * from private.cloud_ai_daily_usage',
 '42501',null,'service role cannot read private daily AI quota counters');
select throws_ok('select * from private.cloud_ai_circuit_breaker',
 '42501',null,'service role cannot read private AI circuit state');
select is(public.expire_stale_trusted_cloud_ai(),1,'stale processing request is expired');
select is(public.expire_stale_trusted_cloud_ai(),0,'trusted AI cleanup is idempotent');
reset role;
select is(
 (select state from public.ai_mediation_requests where id=(select id from ai_fixtures where key='cloud_success')),
 'timed_out','stale processing cannot be published'
);
select is((select count(*) from private.cloud_ai_quota_reservations
 where request_id='30000000-0000-0000-0000-0000000000e1'),
 0::bigint,'prior-day quota reservations are purged');
select is((select count(*) from private.cloud_ai_daily_usage
 where day < (now() at time zone 'UTC')::date),
 0::bigint,'prior-day per-user and per-couple quota counters are purged');
select is((select count(*) from private.cloud_ai_quota_reservations
 where request_id=(select id from ai_fixtures where key='cloud_success')),
 1::bigint,'current-day quota reservations remain');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);

insert into ai_fixtures(key,id)
values
 ('actor_third',public.create_ai_mediation_request(
   (select id from ai_fixtures where key='session'),'cloudflare-workers-ai',
   '@cf/aisingapore/gemma-sea-lion-v4-27b-it','10000000-0000-0000-0000-0000000000f1')),
 ('actor_fourth',public.create_ai_mediation_request(
   (select id from ai_fixtures where key='session'),'cloudflare-workers-ai',
   '@cf/aisingapore/gemma-sea-lion-v4-27b-it','10000000-0000-0000-0000-0000000000f2'));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='actor_third'));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='actor_fourth'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='actor_third'));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='actor_fourth'));
insert into ai_fixtures(key,id)
select 'partner_quota_' || n,
  public.create_ai_mediation_request(
    (select id from ai_fixtures where key='session'),'cloudflare-workers-ai',
    '@cf/aisingapore/gemma-sea-lion-v4-27b-it',gen_random_uuid()
  )
from generate_series(1,3) n;
select public.grant_ai_mediation_consent(id)
from ai_fixtures where key like 'partner_quota_%';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
select public.grant_ai_mediation_consent(id)
from ai_fixtures where key like 'partner_quota_%';
reset role;
set local role service_role;
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='actor_third'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'started')::boolean,
 true,'the third per-user daily reservation is allowed'
);
select is(
 public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='actor_fourth'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'reason',
 'quota_exhausted','the fourth per-user daily reservation is rejected'
);
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='partner_quota_1'),
   '00000000-0000-0000-0000-0000000000e2','20000000-0000-0000-0000-0000000000e3'
 )->>'started')::boolean,
 true,'a second partner may reserve against the couple allowance'
);
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='partner_quota_2'),
   '00000000-0000-0000-0000-0000000000e2','20000000-0000-0000-0000-0000000000e3'
 )->>'started')::boolean,
 true,'a couple may reserve up to five daily requests'
);
select is(
 public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='partner_quota_3'),
   '00000000-0000-0000-0000-0000000000e2','20000000-0000-0000-0000-0000000000e3'
 )->>'reason',
 'quota_exhausted','the sixth per-couple daily reservation is rejected'
);
select lives_ok(
 format('select public.fail_trusted_cloud_ai(%L::uuid,%L::uuid,%L)',
   (select id from ai_fixtures where key='actor_third'),
   '00000000-0000-0000-0000-0000000000e1','provider_unavailable'),
 'provider failure is recorded for the requester');
select lives_ok(
 format('select public.fail_trusted_cloud_ai(%L::uuid,%L::uuid,%L)',
   (select id from ai_fixtures where key='partner_quota_1'),
   '00000000-0000-0000-0000-0000000000e2','provider_unavailable'),
 'second provider failure is recorded');
select lives_ok(
 format('select public.fail_trusted_cloud_ai(%L::uuid,%L::uuid,%L)',
   (select id from ai_fixtures where key='partner_quota_2'),
   '00000000-0000-0000-0000-0000000000e2','provider_unavailable'),
 'third provider failure is recorded');
reset role;
select is(
 (select failure_count from private.cloud_ai_circuit_breaker where singleton),
 3,'three failures open the circuit breaker');
select is(
 (select opened_until > clock_timestamp() from private.cloud_ai_circuit_breaker where singleton),
 true,'the circuit breaker opens for a bounded recovery period');
reset role;
delete from private.cloud_ai_daily_usage;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);
insert into ai_fixtures(key,id)
values('circuit_request',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),'cloudflare-workers-ai',
 '@cf/aisingapore/gemma-sea-lion-v4-27b-it','10000000-0000-0000-0000-0000000000f3'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='circuit_request'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='circuit_request'));
reset role;
set local role service_role;
select is(
 public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='circuit_request'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'reason',
 'circuit_open','an open circuit prevents additional provider calls');
reset role;
update private.cloud_ai_circuit_breaker
set failure_count=0, window_started_at=null, opened_until=null
where singleton;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);

insert into ai_fixtures(key,id)
values('cloud_quota',public.create_ai_mediation_request(
 (select id from ai_fixtures where key='session'),
 'cloudflare-workers-ai','@cf/aisingapore/gemma-sea-lion-v4-27b-it',
 '10000000-0000-0000-0000-0000000000e6'
));
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_quota'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select public.grant_ai_mediation_consent((select id from ai_fixtures where key='cloud_quota'));
reset role;
insert into private.cloud_ai_quota_reservations(request_id, day)
select gen_random_uuid(), (now() at time zone 'UTC')::date from generate_series(1,20);
set local role service_role;
select is(
 (public.begin_trusted_cloud_ai(
   (select id from ai_fixtures where key='cloud_quota'),
   '00000000-0000-0000-0000-0000000000e1','20000000-0000-0000-0000-0000000000e2'
 )->>'started')::boolean,
 false,'trusted daily quota is capped at twenty reservations'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e1',true);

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
select is((select count(*) from private.cloud_ai_quota_reservations
 where request_id=(select id from ai_fixtures where key='cloud_success')),
 1::bigint,'account deletion does not erase the daily quota reservation');

select * from finish();
rollback;

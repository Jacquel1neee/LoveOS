begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000110','delete1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000111','delete2@example.test','authenticated','authenticated',now(),now(),now());
create temporary table delete_fixtures(key text primary key,id uuid,token text);
grant all on delete_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Delete one');
insert into delete_fixtures select 'invite',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000111',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Delete two');
select public.accept_couple_invitation((select token from delete_fixtures where key='invite'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
insert into delete_fixtures(key,id)
values('couple',public.confirm_couple_invitation((select id from delete_fixtures where key='invite')));
insert into delete_fixtures(key,id)
values('mode',public.propose_couple_modes(array['mission'],null,null));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000111',true);
select public.decide_couple_modes((select id from delete_fixtures where key='mode'),true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
insert into delete_fixtures(key,id)
values('reward',public.create_couple_reward(
  null,'Synthetic reward','Synthetic description','custom_rewards','meal',
  100,1,false,'common',null,null,'Synthetic instructions','Consent',true,'Optional',
  '00000000-0000-0000-0000-000000000111'
));
select public.set_couple_reward_enabled((select id from delete_fixtures where key='reward'),true);
insert into delete_fixtures(key,id)
values('wheel',public.create_challenge_wheel('Deletion test wheel'));
insert into delete_fixtures(key,id)
values('entry',public.add_challenge_wheel_entry(
  (select id from delete_fixtures where key='wheel'),'do_dishes','Wash dishes',10
));
insert into delete_fixtures(key,id)
select 'spin',public.spin_challenge_wheel(
  (select id from delete_fixtures where key='wheel'),
  '30000000-0000-0000-0000-000000000111'
);
insert into delete_fixtures(key,id)
values('agreement',public.create_love_agreement(
  '30000000-0000-0000-0000-000000000112','Deletion test agreement','Synthetic rules.',
  current_date,null,100,300,500,100,
  '[{"category":"promises","name":"Keep a promise","description":"An agreed rule.","applicable_participants":["both"],"deduction_lc":100,"challenge_recommendation":"Repair together.","severity":"moderate","effective_start":null,"effective_end":null}]'::jsonb
));
select public.submit_love_agreement((select id from delete_fixtures where key='agreement'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000111',true);
select public.decide_love_agreement((select id from delete_fixtures where key='agreement'),true);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
insert into delete_fixtures(key,id)
select 'rule',id from public.love_agreement_rules
where agreement_id=(select id from delete_fixtures where key='agreement');
insert into delete_fixtures(key,id)
values('violation',public.create_love_violation_report(
  (select id from delete_fixtures where key='agreement'),
  (select id from delete_fixtures where key='rule'),
  '00000000-0000-0000-0000-000000000111',current_date,'Synthetic event.',50,
  '30000000-0000-0000-0000-000000000113'
));
reset role;
update public.wallets set available_balance=100
where owner_user_id in ('00000000-0000-0000-0000-000000000110','00000000-0000-0000-0000-000000000111')
  and couple_id=(select id from delete_fixtures where key='couple');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
select public.confirm_love_violation_deduction((select id from delete_fixtures where key='violation'),50);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000111',true);
select public.confirm_love_violation_deduction((select id from delete_fixtures where key='violation'),50);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
insert into delete_fixtures(key,id)
values('redemption',public.redeem_couple_reward(
  (select id from delete_fixtures where key='reward'),
  '30000000-0000-0000-0000-000000000110'
));
insert into delete_fixtures(key,id) values('challenge',public.prepare_account_deletion());
select throws_ok(
 format('select public.delete_own_account(%L::uuid)',(select id from delete_fixtures where key='challenge')),
 'P0001','reauthentication required','old session cannot delete account'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000111',true);
select throws_ok(
 format('select public.delete_own_account(%L::uuid)',(select id from delete_fixtures where key='challenge')),
 'P0001','deletion challenge unavailable','another account cannot use the challenge'
);
reset role;
update private.account_deletion_challenges
set expires_at=clock_timestamp()-interval '1 second'
where id=(select id from delete_fixtures where key='challenge');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000110',true);
select throws_ok(
 format('select public.delete_own_account(%L::uuid)',(select id from delete_fixtures where key='challenge')),
 'P0001','deletion challenge unavailable','expired challenge cannot delete account'
);
update delete_fixtures set id=public.prepare_account_deletion() where key='challenge';
reset role;
insert into auth.sessions(id,user_id,created_at,updated_at)
values('20000000-0000-0000-0000-000000000110',
  '00000000-0000-0000-0000-000000000110',clock_timestamp(),clock_timestamp());
set local role authenticated;
select set_config('request.jwt.claims',
 '{"sub":"00000000-0000-0000-0000-000000000110","session_id":"20000000-0000-0000-0000-000000000110","role":"authenticated"}',true);
select lives_ok(
 format('select public.delete_own_account(%L::uuid)',(select id from delete_fixtures where key='challenge')),
 'deleting an active account handles pending reservations'
);
reset role;
select is((select count(*) from auth.users where id='00000000-0000-0000-0000-000000000110'),
 0::bigint,'deleting user is removed');
select is((select count(*) from auth.sessions where user_id='00000000-0000-0000-0000-000000000110'),
 0::bigint,'deleting user sessions are removed');
select is((select count(*) from public.couples where id=(select id from delete_fixtures where key='couple')),
 0::bigint,'shared couple is deleted');
select is((select count(*) from public.reward_redemptions where id=(select id from delete_fixtures where key='redemption')),
 0::bigint,'pending redemption is deleted with the couple');
select is((select count(*) from public.challenge_wheel_spins where id=(select id from delete_fixtures where key='spin')),
 0::bigint,'challenge wheel history is deleted with the couple');
select is((select count(*) from public.love_deduction_records where report_id=(select id from delete_fixtures where key='violation')),
 0::bigint,'deduction records are deleted with the couple');
select is((select count(*) from auth.users where id='00000000-0000-0000-0000-000000000111'),
 1::bigint,'other partner account remains');
select * from finish();
rollback;

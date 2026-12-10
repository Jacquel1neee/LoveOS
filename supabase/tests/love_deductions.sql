begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000a1','ld1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000a2','ld2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000a3','ld3@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000a4','ld4@example.test','authenticated','authenticated',now(),now(),now());
create temporary table deduction_fixtures(key text primary key,id uuid,token text);
grant all on deduction_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
insert into public.profiles values(auth.uid(),'LD1',now(),now());
insert into deduction_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
insert into public.profiles values(auth.uid(),'LD2',now(),now());
select public.accept_couple_invitation((select token from deduction_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select public.confirm_couple_invitation((select id from deduction_fixtures where key='a'));

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
insert into deduction_fixtures(key,id)
values('agreement',public.create_love_agreement(
 '10000000-0000-0000-0000-0000000000a1','Deduction rules','Voluntary game rules.',current_date,null,
 100,300,500,100,
 '[{"category":"promises","name":"Keep an agreed promise","description":"A voluntary approved rule.","applicable_participants":["both"],"deduction_lc":100,"challenge_recommendation":"Complete a small repair task.","severity":"moderate","effective_start":null,"effective_end":null}]'::jsonb
));
select public.submit_love_agreement((select id from deduction_fixtures where key='agreement'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
select public.decide_love_agreement((select id from deduction_fixtures where key='agreement'),true);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
insert into deduction_fixtures(key,id)
values('rule',(select id from public.love_agreement_rules where agreement_id=(select id from deduction_fixtures where key='agreement')));
insert into deduction_fixtures(key,id)
values('report',public.create_love_violation_report(
 (select id from deduction_fixtures where key='agreement'),
 (select id from deduction_fixtures where key='rule'),
 '00000000-0000-0000-0000-0000000000a2',
 current_date,'The agreed promise was not completed.',50,
 '10000000-0000-0000-0000-0000000000a2'
));
select is(
 (select state from public.love_violation_reports where id=(select id from deduction_fixtures where key='report')),
 'awaiting_response','violation report starts awaiting response'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
select lives_ok(
 format($$select public.submit_love_violation_explanation(%L::uuid,'I forgot and will repair it.')$$,(select id from deduction_fixtures where key='report')),
 'reported partner submits explanation'
);
select is(
 (select state from public.love_violation_reports where id=(select id from deduction_fixtures where key='report')),
 'explanation_submitted','explanation state is recorded'
);

reset role;
update public.wallets set available_balance=100
where couple_id=(select m.couple_id from private.active_members m where m.user_id='00000000-0000-0000-0000-0000000000a2')
and owner_user_id='00000000-0000-0000-0000-0000000000a2';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select lives_ok(
 format('select public.confirm_love_violation_deduction(%L::uuid,50)',(select id from deduction_fixtures where key='report')),
 'reporter submits first mutual confirmation'
);
select throws_ok(
 format('select public.confirm_love_violation_deduction(%L::uuid,60)',(select id from deduction_fixtures where key='report')),
 'P0001','mutual deduction amount disagreement',
 'second partner cannot change confirmed amount'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
select lives_ok(
 format('select public.confirm_love_violation_deduction(%L::uuid,50)',(select id from deduction_fixtures where key='report')),
 'reported partner submits second mutual confirmation'
);
select is(
 (select state from public.love_violation_reports where id=(select id from deduction_fixtures where key='report')),
 'deducted','both confirmations settle deduction exactly once'
);
select is(
 (select available_balance from public.wallets where wallet_type='personal'),
 50,'deduction moves 50 LC to settled spending'
);
select is(
 (select reserved_balance from public.wallets where wallet_type='personal'),
 0,'deduction never uses reserved points'
);
select is(
 (select count(*) from public.love_deduction_records where report_id=(select id from deduction_fixtures where key='report')),
 1::bigint,'exactly one deduction record is created'
);
select lives_ok(
 format('select public.reverse_love_violation_deduction(%L::uuid)',(select id from deduction_fixtures where key='report')),
 'authorized participant reverses settled deduction'
);
select is(
 (select state from public.love_violation_reports where id=(select id from deduction_fixtures where key='report')),
 'reversed','deduction reversal state is recorded'
);
select is(
 (select available_balance from public.wallets where wallet_type='personal'),
 100,'reversal restores available balance'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
insert into deduction_fixtures(key,id)
select 'cancel', public.create_love_violation_report(
 (select id from deduction_fixtures where key='agreement'),
 (select id from deduction_fixtures where key='rule'),
 '00000000-0000-0000-0000-0000000000a2',
 current_date,'Cancel this report.',10,
 '10000000-0000-0000-0000-0000000000a3'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select lives_ok(
 format('select public.cancel_love_violation(%L::uuid)',(select id from deduction_fixtures where key='cancel')),
 'reporter can cancel unresolved report'
);
select is(
 (select state from public.love_violation_reports where id=(select id from deduction_fixtures where key='cancel')),
 'cancelled','cancelled report is not settled'
);

select * from finish();
rollback;

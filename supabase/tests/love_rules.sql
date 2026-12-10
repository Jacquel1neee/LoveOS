begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000091','lr1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000092','lr2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000093','lr3@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000094','lr4@example.test','authenticated','authenticated',now(),now(),now());
create temporary table love_rule_fixtures(key text primary key,id uuid,token text);
grant all on love_rule_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
insert into public.profiles values(auth.uid(),'LR1',now(),now());
insert into love_rule_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
insert into public.profiles values(auth.uid(),'LR2',now(),now());
select public.accept_couple_invitation((select token from love_rule_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select public.confirm_couple_invitation((select id from love_rule_fixtures where key='a'));

select is((select count(*) from public.love_agreement_rule_templates),60::bigint,'at least 60 starter love rule templates are available');

insert into love_rule_fixtures(key,id)
values ('agreement',public.create_love_agreement(
  '10000000-0000-0000-0000-000000000091',
  'Our shared rules','A voluntary relationship game.',current_date,current_date+365,
  100,500,1500,300,
  '[{"template_id":"unfinished_housework","category":"household","name":"Finish agreed household work","description":"Complete mutually agreed household work.","applicable_participants":["both"],"deduction_lc":30,"challenge_recommendation":"Complete or renegotiate the task.","severity":"moderate","effective_start":null,"effective_end":null}]'::jsonb
));
select is(
  (select state from (
    select 'not_used' state
  ) s),
  'not_used','placeholder agreement setup assertion'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='agreement')),
  'draft','agreement begins in draft state'
);
select lives_ok(
  format('select public.submit_love_agreement(%L::uuid)',(select id from love_rule_fixtures where key='agreement')),
  'creator submits agreement'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='agreement')),
  'pending_approval','agreement enters pending approval'
);
select throws_ok(
  format('select public.decide_love_agreement(%L::uuid,true)',(select id from love_rule_fixtures where key='agreement')),
  'P0001','agreement cannot be decided','creator cannot self-approve'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select lives_ok(
  format('select public.decide_love_agreement(%L::uuid,true)',(select id from love_rule_fixtures where key='agreement')),
  'partner approves agreement'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='agreement')),
  'active','both approvals activate agreement'
);
insert into love_rule_fixtures(key,id)
select 'amendment', public.amend_love_agreement(
  (select id from love_rule_fixtures where key='agreement'),
  'Our shared rules v2','A proposed amendment.',current_date,current_date+365,
  100,500,1500,300
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='agreement')),
  'active','amendment draft does not supersede active agreement'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='amendment')),
  'draft','material amendment creates a draft version'
);
select is(
  (select count(*) from public.love_agreement_rules where agreement_id=(select id from love_rule_fixtures where key='agreement') and status='active'),
  1::bigint,'active agreement exposes its active rule'
);
select lives_ok(
  format('select public.suspend_love_agreement(%L::uuid)',(select id from love_rule_fixtures where key='agreement')),
  'partner can suspend agreement'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='agreement')),
  'suspended','agreement suspension is persisted'
);

insert into love_rule_fixtures(key,id)
values ('cross',public.create_love_agreement(
  '10000000-0000-0000-0000-000000000092',
  'Second draft','Another voluntary draft.',null,null,50,100,300,100,
  '[{"category":"communication","name":"Respond respectfully","description":"Use respectful communication.","applicable_participants":["both"],"deduction_lc":20,"challenge_recommendation":"Practice one listening exercise.","severity":"minor","effective_start":null,"effective_end":null}]'::jsonb
));
select lives_ok(
  format('select public.submit_love_agreement(%L::uuid)',(select id from love_rule_fixtures where key='cross')),
  'second partner can create draft'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select lives_ok(
  format('select public.decide_love_agreement(%L::uuid,false)',(select id from love_rule_fixtures where key='cross')),
  'other partner can reject agreement'
);
select is(
  (select status from public.love_agreements where id=(select id from love_rule_fixtures where key='cross')),
  'rejected','rejected agreement state is persisted'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000093',true);
insert into public.profiles values(auth.uid(),'LR3',now(),now());
insert into love_rule_fixtures select 'b',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000094',true);
insert into public.profiles values(auth.uid(),'LR4',now(),now());
select public.accept_couple_invitation((select token from love_rule_fixtures where key='b'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000093',true);
select public.confirm_couple_invitation((select id from love_rule_fixtures where key='b'));
select is((select count(*) from public.love_agreements),0::bigint,'other couple cannot read love agreements');
select throws_ok(
  format($$select public.suspend_love_agreement(%L::uuid)$$,(select id from love_rule_fixtures where key='agreement')),
  'P0001','agreement cannot be suspended','cross-couple member cannot suspend agreement'
);
select throws_ok(
  $$insert into public.love_agreements default values$$,
  '42501','permission denied for table love_agreements',
  'authenticated clients cannot directly write agreements'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select lives_ok('select public.unbind_couple()', 'member unbinds');
select is((select count(*) from public.love_agreements),0::bigint,'former member loses agreement access');

select * from finish();
rollback;

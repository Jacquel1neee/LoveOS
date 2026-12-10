begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000b1','pc1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000b2','pc2@example.test','authenticated','authenticated',now(),now(),now());
create temporary table challenge_fixtures(key text primary key,id uuid,token text);
grant all on challenge_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
insert into public.profiles values(auth.uid(),'PC1',now(),now());
insert into challenge_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',true);
insert into public.profiles values(auth.uid(),'PC2',now(),now());
select public.accept_couple_invitation((select token from challenge_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select public.confirm_couple_invitation((select id from challenge_fixtures where key='a'));

select is((select count(*) from public.punishment_templates),80::bigint,'at least 60 safe challenge templates are available');
insert into challenge_fixtures(key,id)
values('challenge',public.create_punishment_challenge(
 'do_dishes','Wash dishes','Clean the dishes together.', 'household','easy','30 minutes',
 current_date,current_date+7,'Wash dishes and confirm together.',
 '10000000-0000-0000-0000-0000000000b1'
));
select is(
 (select state from public.punishment_challenges where id=(select id from challenge_fixtures where key='challenge')),
 'proposed','challenge starts proposed'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',true);
select lives_ok(
 format('select public.accept_punishment_challenge(%L::uuid)',(select id from challenge_fixtures where key='challenge')),
 'invited participant voluntarily accepts'
);
select lives_ok(
 format($$select public.submit_punishment_challenge(%L::uuid,'Dishes washed.')$$,(select id from challenge_fixtures where key='challenge')),
 'invited participant submits completion'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select lives_ok(
 format($$select public.complete_punishment_challenge(%L::uuid,'Confirmed.')$$,(select id from challenge_fixtures where key='challenge')),
 'creator reviews and completes challenge'
);
select is(
 (select state from public.punishment_challenges where id=(select id from challenge_fixtures where key='challenge')),
 'completed','challenge lifecycle reaches completed'
);

insert into challenge_fixtures(key,id)
values('withdraw',public.create_punishment_challenge(
 null,'Voluntary custom challenge','No pressure to accept.', 'custom','easy','15 minutes',
 null,null,'Optional text submission.',
 '10000000-0000-0000-0000-0000000000b2'
));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b2',true);
select lives_ok(
 format('select public.withdraw_punishment_challenge(%L::uuid)',(select id from challenge_fixtures where key='withdraw')),
 'invited participant can withdraw'
);
select is(
 (select state from public.punishment_challenges where id=(select id from challenge_fixtures where key='withdraw')),
 'withdrawn','withdrawal state is recorded'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
insert into challenge_fixtures(key,id)
values('wheel',public.create_challenge_wheel('Evening wheel'));
insert into challenge_fixtures(key,id)
values('entry',public.add_challenge_wheel_entry(
 (select id from challenge_fixtures where key='wheel'),'do_dishes','Wash dishes',10
));
insert into challenge_fixtures(key,id)
select 'spin',public.spin_challenge_wheel(
 (select id from challenge_fixtures where key='wheel'),
 '10000000-0000-0000-0000-0000000000b3'
);
select is(
 (select entry_id from public.challenge_wheel_spins where entry_id=(select id from challenge_fixtures where key='spin')),
 (select id from challenge_fixtures where key='entry'),'wheel spin selects an enabled entry'
);
select throws_ok(
 $$insert into public.punishment_challenges default values$$,
 '42501','permission denied for table punishment_challenges',
 'authenticated clients cannot directly write challenges'
);

select * from finish();
rollback;

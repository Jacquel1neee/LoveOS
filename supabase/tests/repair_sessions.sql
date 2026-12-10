begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000c1','rp1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000c2','rp2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000c3','rp3@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000c4','rp4@example.test','authenticated','authenticated',now(),now(),now());
create temporary table repair_fixtures(key text primary key,id uuid,token text);
grant all on repair_fixtures to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
insert into public.profiles values(auth.uid(),'RP1',now(),now());
insert into repair_fixtures select 'a',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',true);
insert into public.profiles values(auth.uid(),'RP2',now(),now());
select public.accept_couple_invitation((select token from repair_fixtures where key='a'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
select public.confirm_couple_invitation((select id from repair_fixtures where key='a'));

insert into repair_fixtures(key,id)
values('session',public.create_repair_session(
 'I want to reconnect','I want to listen with care.','Tonight'
));
select is(
 (select state from public.repair_sessions where id=(select id from repair_fixtures where key='session')),
 'pending','reconciliation invitation starts pending'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c2',true);
select lives_ok(
 format($$select public.decide_repair_session(%L::uuid,'accepted')$$,(select id from repair_fixtures where key='session')),
 'recipient accepts reconciliation invitation'
);
select lives_ok(
 format($$select public.save_repair_perspective(%L::uuid,'We had a misunderstanding.','I felt hurt.','My perspective is private at first.','I need calm listening.','I hope to feel understood.','I am willing to listen.','A calm conversation.',false)$$,(select id from repair_fixtures where key='session')),
 'partner saves a private perspective'
);
select is(
 (select count(*) from public.repair_perspectives where author_user_id='00000000-0000-0000-0000-0000000000c1'),
 0::bigint,'partner draft is not visible to the initiating partner when unshared'
);
select lives_ok(
 format($$select public.save_repair_perspective(%L::uuid,'We had a misunderstanding.','I felt hurt.','My perspective is shared.','I need calm listening.','I hope to feel understood.','I am willing to listen.','A calm conversation.',true)$$,(select id from repair_fixtures where key='session')),
 'partner can share perspective'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
select is(
 (select count(*) from public.repair_perspectives where session_id=(select id from repair_fixtures where key='session') and shared=true),
 1::bigint,'initiator can read explicitly shared perspective'
);
select lives_ok(
 format($$select public.complete_repair_session(%L::uuid)$$,(select id from repair_fixtures where key='session')),
 'participant completes reconciliation'
);
select is(
 (select state from public.repair_sessions where id=(select id from repair_fixtures where key='session')),
 'completed','repair session reaches completed'
);
select is((select count(*) from public.repair_task_templates),60::bigint,'60 repair task templates are available');

select throws_ok(
 $$insert into public.repair_sessions default values$$,
 '42501','permission denied for table repair_sessions',
 'authenticated clients cannot directly write repair sessions'
);

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c3',true);
insert into public.profiles values(auth.uid(),'RP3',now(),now());
insert into repair_fixtures select 'b',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c4',true);
insert into public.profiles values(auth.uid(),'RP4',now(),now());
select public.accept_couple_invitation((select token from repair_fixtures where key='b'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c3',true);
select public.confirm_couple_invitation((select id from repair_fixtures where key='b'));
select is((select count(*) from public.repair_sessions),0::bigint,'other couple cannot read repair sessions');

select * from finish();
rollback;

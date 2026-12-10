begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000101','report1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000102','report2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-000000000103','report3@example.test','authenticated','authenticated',now(),now(),now());
create temporary table report_fixtures (key text primary key, id uuid, token text);
grant all on report_fixtures to authenticated, service_role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Reporter');
insert into report_fixtures select 'invite',invitation_id,invitation_token from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000102',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Partner');
select public.accept_couple_invitation((select token from report_fixtures where key='invite'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000101',true);
select public.confirm_couple_invitation((select id from report_fixtures where key='invite'));
select throws_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000103','other','unrelated')$$,
 'P0001','partner unavailable','unrelated users cannot be reported'
);
select throws_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000102','other','  ')$$,
 'P0001','invalid report','empty details are rejected'
);
select throws_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000102','unknown','details')$$,
 'P0001','invalid report','invalid category is rejected'
);
insert into report_fixtures(key,id)
values ('report', public.report_partner('00000000-0000-0000-0000-000000000102','privacy','Synthetic report'));
select throws_ok('select * from public.pending_partner_reports()',
 '42501',null,'client cannot read the moderation queue');
select throws_ok('select * from private.partner_reports',
 '42501',null,'client cannot read reports directly');
select throws_ok(
 format('select public.delete_partner_report(%L::uuid)',(select id from report_fixtures where key='report')),
 '42501',null,'client cannot delete a report'
);
select public.block_current_partner('00000000-0000-0000-0000-000000000102');
select lives_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000102','other','After blocking')$$,
 'a previously blocked partner can still be reported'
);
select public.report_partner('00000000-0000-0000-0000-000000000102','other','Third');
select public.report_partner('00000000-0000-0000-0000-000000000102','other','Fourth');
select public.report_partner('00000000-0000-0000-0000-000000000102','other','Fifth');
select throws_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000102','other','Sixth')$$,
 'P0001','report limit reached','per-user report limit is enforced'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000102',true);
select lives_ok(
 $$select public.report_partner('00000000-0000-0000-0000-000000000101','other','Former partner report')$$,
 'blocked user can report their former partner'
);
select is((select display_name from public.my_former_partners()),'Reporter',
 'blocked user retains a snapshot for reporting');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000103',true);
select is((select count(*) from public.my_former_partners()),0::bigint,'unrelated user cannot see former partners');
reset role;
set local role service_role;
select is((select count(*) from public.pending_partner_reports()),6::bigint,'service role can review queue');
select lives_ok(
 format('select public.resolve_partner_report(%L::uuid)',(select id from report_fixtures where key='report')),
 'service role can resolve a report'
);
select is((select count(*) from public.pending_partner_reports()),5::bigint,'resolved report leaves pending queue');
select throws_ok(
 format('select public.resolve_partner_report(%L::uuid)',(select id from report_fixtures where key='report')),
 'P0001','pending report not found','resolution cannot be replayed'
);
select lives_ok(
 format('select public.delete_partner_report(%L::uuid)',(select id from report_fixtures where key='report')),
 'service role can delete a specific report'
);
select * from finish();
rollback;

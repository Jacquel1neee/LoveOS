begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, pg_temp;
select plan(33);
-- These are local, rolled-back synthetic records. No Google credentials are used.
insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous) values
 ('00000000-0000-4000-8000-000000001001','google-public-a@example.test','authenticated','authenticated',now(),now(),now(),'{"provider":"google"}','{}',false),
 ('00000000-0000-4000-8000-000000001002','google-public-b@example.test','authenticated','authenticated',now(),now(),now(),'{"provider":"google"}','{}',false),
 ('00000000-0000-4000-8000-000000001003','email-spoof@example.test','authenticated','authenticated',now(),now(),now(),'{"provider":"email"}','{"provider":"google"}',false),
 ('00000000-0000-4000-8000-000000001004','google-unconfirmed@example.test','authenticated','authenticated',now(),now(),null,'{"provider":"google"}','{}',false),
 ('00000000-0000-4000-8000-000000001005','google-anon@example.test','authenticated','authenticated',now(),now(),now(),'{"provider":"google"}','{}',true),
 ('00000000-0000-4000-8000-000000001006','legacy-allowed@example.test','authenticated','authenticated',now(),now(),now(),'{"provider":"email"}','{}',false);
insert into private.beta_signup_allowlist(email) values('legacy-allowed@example.test');
insert into auth.sessions(id,user_id,created_at,updated_at,not_after)
 select ('10000000-0000-4000-8000-00000000100'||n)::uuid,
 ('00000000-0000-4000-8000-00000000100'||n)::uuid,now(),now(),now()+interval '1 hour'
 from generate_series(1,6) n;
insert into auth.sessions(id,user_id,created_at,updated_at,not_after) values
 ('10000000-0000-4000-8000-000000001007','00000000-0000-4000-8000-000000001001',now(),now(),now()-interval '1 hour');
update private.loveos_admission_config set gate_active=false,public_google=true where singleton;
create temporary table google_fixture(id uuid,code text);
grant all on google_fixture to authenticated;
-- SET ROLE alone leaves session_user=postgres and masks the actual production bug.
set local session authorization authenticator;
set local role authenticated;
select is(session_user::text,'authenticator','exercise the PostgREST session-user path');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001001"}',true);
select is(public.is_verified_account(),true,'public Google user with live session and no allowlist');
select is(public.loveos_age_declared(),false,'ordinary access does not need adult declaration');
select lives_ok('select public.loveos_admission_pre_request()','ordinary requests permitted');
select lives_ok($$insert into public.profiles(user_id,display_name) values(auth.uid(),'Google A')$$,'new public account can save profile');
select is((select count(*) from public.profiles where user_id=auth.uid()),1::bigint,'profile visible');
select is((select count(*) from public.my_couple()),0::bigint,'unbound Google user can load home');
select lives_ok('select * from public.my_couple_invitations()','invitation list available');
select lives_ok('select * from public.my_partner_blocks()','block list available');
select lives_ok('select * from public.my_former_partners()','former partner list available');
insert into google_fixture select * from public.create_couple_invitation();
select ok((select code ~ '^[a-z0-9]{6}$' from google_fixture),'public account creates short invite');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001002","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001002"}',true);
select is(public.is_verified_account(),true,'second public Google account verified');
select is((select count(*) from public.profiles where user_id='00000000-0000-4000-8000-000000001001'),0::bigint,'unrelated profile isolated');
insert into public.profiles(user_id,display_name) values(auth.uid(),'Google B');
select is(public.accept_couple_invitation((select code from google_fixture)),'accepted','second user accepts');
select is((select count(*) from public.my_couple()),0::bigint,'no binding until creator confirms');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001001"}',true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)',(select id from google_fixture)),'creator confirms binding');
select is((select count(*) from public.my_couple()),1::bigint,'bound user can load home');
select lives_ok('select * from public.get_couple_settings()','settings available');
select lives_ok('select * from public.my_mode_proposals()','mode proposals available');
select lives_ok('select * from public.my_couple_game_state()','game state available');
select lives_ok('select * from public.my_couple_resume_proposals()','resume proposals available');
select lives_ok('select * from public.my_couple_activity()','activity available');
select lives_ok('select public.reserve_loveos_daily_ai()','public Google user reaches daily AI quota RPC');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001003","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001003"}',true);
select is(public.is_verified_account(),false,'user-editable provider spoof rejected');
select throws_ok('select * from public.my_couple()','P0001','verified account required','unlisted email cannot read couple RPC');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001004","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001004"}',true);
select is(public.is_verified_account(),false,'unconfirmed Google email rejected');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001005","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001005"}',true);
select is(public.is_verified_account(),false,'anonymous rejected');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001002"}',true);
select is(public.is_verified_account(),false,'another user session rejected');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001007"}',true);
select is(public.is_verified_account(),false,'expired session rejected');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated"}',true);
select is(public.is_verified_account(),false,'missing session rejected');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001006","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001006"}',true);
select is(public.is_verified_account(),true,'legacy allowlisted login still works');
reset role;
reset session authorization;
update private.loveos_admission_config set public_google=false where singleton;
set local session authorization authenticator;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001001","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001001"}',true);
select is(public.is_verified_account(),false,'turning public Google off revokes unlisted access');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001006","role":"authenticated","session_id":"10000000-0000-4000-8000-000000001006"}',true);
select is(public.is_verified_account(),true,'legacy allowlist remains valid when public Google off');
reset role;
reset session authorization;
select * from finish();
rollback;

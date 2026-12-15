begin;
create extension if not exists pgtap with schema extensions;
select plan(12);
insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000901','daily1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-4000-8000-000000000902','daily2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-4000-8000-000000000903','daily3@example.test','authenticated','authenticated',now(),now(),null);
delete from private.loveos_daily_ai_global;
delete from private.loveos_daily_ai_user;
set local role anon;
select throws_ok('select public.reserve_loveos_daily_ai()', '42501', null,'anonymous cannot reserve');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000903',true);
select throws_ok('select public.reserve_loveos_daily_ai()', '42501', null,'unverified cannot reserve');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000901',true);
select ok(public.reserve_loveos_daily_ai(),'first');
select ok(public.reserve_loveos_daily_ai(),'second');
select ok(public.reserve_loveos_daily_ai(),'third');
select is(public.reserve_loveos_daily_ai(),false,'per user limit');
select throws_ok('select * from private.loveos_daily_ai_user','42501',null,'quota private');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000902',true);
select ok(public.reserve_loveos_daily_ai(),'other user independent');
reset role;
update private.loveos_daily_ai_global set used=9 where day=(now() at time zone 'UTC')::date;
set local role authenticated;
select ok(public.reserve_loveos_daily_ai(),'last global slot');
select is(public.reserve_loveos_daily_ai(),false,'global cap');
reset role;
select is((select used from private.loveos_daily_ai_global where day=(now() at time zone 'UTC')::date),10,'global counter capped');
select is((select used from private.loveos_daily_ai_user where user_id='00000000-0000-4000-8000-000000000902'),2,'denials do not increment');
select * from finish();
rollback;

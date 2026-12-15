begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000f9','preview-limit@example.test','authenticated','authenticated',now(),now(),now());
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f9',true);
select ok(not has_function_privilege('authenticated','private.loveos_preview_invitation_original(text)','execute'),'original preview cannot bypass wrapper');
select ok(not has_function_privilege('authenticated','private.loveos_preview_token(text)','execute'),'short-code resolver is private');
select is(private.loveos_preview_token(' A7K2M9 '),private.loveos_short_token('a7k2m9'),'preview normalizes short code');
select is(private.loveos_preview_token(repeat('a',64)),repeat('a',64),'legacy token remains valid input');
select count(private.loveos_preview_token('a7k2m9')) from generate_series(1,29);
select throws_ok($$select private.loveos_preview_token('a7k2m9')$$,'P0001','invitation preview rate limited','preview guesses are limited');
update private.loveos_invitation_preview_attempts set window_start=now()-interval '2 hours' where user_id=auth.uid();
select lives_ok($$select private.loveos_preview_token('a7k2m9')$$,'preview limit resets after window');
select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000d1','short-code-a@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000d2','short-code-b@example.test','authenticated','authenticated',now(),now(),now());
update private.loveos_admission_config set gate_active=false,public_google=true where singleton;
select is(public.before_beta_user_created('{"user":{"email":"short-code-public@example.test","app_metadata":{"provider":"google"}}}'::jsonb),'{}'::jsonb,'public Google independent of global age gate');
select ok(public.before_beta_user_created('{"user":{"email":"short-code-public@example.test","app_metadata":{"provider":"email"}}}'::jsonb) ? 'error','unlisted password still denied');
select ok(not has_function_privilege('authenticated','public.before_beta_user_created(jsonb)','execute'),'hook ACL preserved');
-- A pre-existing, unexpired long invitation must still work during migration.
insert into private.invitations(id,creator,token_hash,expires_at)
values('00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000d2',extensions.digest(repeat('a',64),'sha256'),now()+interval '1 hour');
create temporary table short_fixture(id uuid,code text);
grant all on short_fixture to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.method','POST',true);
select set_config('request.path','/rpc/create_couple_invitation',true);
select is(public.loveos_age_declared(),false,'no declaration');
select lives_ok('select public.loveos_admission_pre_request()','ordinary RPC permitted without age declaration');
select lives_ok($$insert into public.profiles(user_id,display_name) values(auth.uid(),'Code A')$$,'ordinary profile permitted');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Code B');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select is(public.accept_couple_invitation(repeat('a',64)),'accepted','existing long invitation still works');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select lives_ok($$select public.cancel_couple_invitation('00000000-0000-0000-0000-0000000000d3')$$,'legacy invitation can be cancelled');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
insert into short_fixture select * from public.create_couple_invitation();
select ok((select code ~ '^[a-z0-9]{6}$' and code ~ '[a-z]' and code ~ '[0-9]' from short_fixture),'new code six mixed characters');
select is(public.accept_couple_invitation((select code from short_fixture)),'invalid','self acceptance denied');
reset role;
select ok((select expires_at<=now()+interval '15 minutes' from private.invitations where id=(select id from short_fixture)),'short expiry');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d2',true);
select is(public.accept_couple_invitation((select upper(code) from short_fixture)),'accepted','uppercase accepted');
select is(public.accept_couple_invitation((select code from short_fixture)),'invalid','cannot accept twice');
select is((select count(*) from public.couples),0::bigint,'acceptance alone does not bind');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)',(select id from short_fixture)),'creator confirms');
select is((select count(*) from public.couples),1::bigint,'binding works without declaration');
reset role;
select ok(not has_function_privilege('authenticated','private.loveos_short_token(text)','execute'),'short token mapping is private');
select ok(not has_table_privilege('authenticated','private.loveos_short_code_key','select'),'short token secret is private');
select ok((select octet_length(secret)=32 from private.loveos_short_code_key where singleton),'server secret is 256 bits');
select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values
 ('00000000-0000-0000-0000-0000000000f1','block1@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000f2','block2@example.test','authenticated','authenticated',now(),now(),now()),
 ('00000000-0000-0000-0000-0000000000f3','block3@example.test','authenticated','authenticated',now(),now(),now());
create temporary table block_tokens (id uuid, token text);
grant all on block_tokens to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'First');
insert into block_tokens select * from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Second');
select public.accept_couple_invitation((select token from block_tokens));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',true);
select public.confirm_couple_invitation((select id from block_tokens));
select throws_ok(
 $$select public.block_current_partner('00000000-0000-0000-0000-0000000000f3')$$,
 'P0001','active partner changed','cannot block an unrelated user'
);
select lives_ok(
 $$select public.block_current_partner('00000000-0000-0000-0000-0000000000f2')$$,
 'partner can block and unbind'
);
select is((select count(*) from public.my_couple()),0::bigint,'blocker is unbound');
select is((select display_name from public.my_partner_blocks()),'Second','blocker can see their block');
select throws_ok(
 $$select * from private.partner_blocks$$,
 '42501',null,'client cannot read private blocks directly'
);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',true);
select is((select count(*) from public.my_couple()),0::bigint,'blocked partner is unbound');
select is((select count(*) from public.my_partner_blocks()),0::bigint,'blocked partner cannot see the other user block');
select throws_ok(
 $$select public.unblock_partner('00000000-0000-0000-0000-0000000000f1')$$,
 'P0001','block not found','blocked partner cannot remove another user block'
);
delete from block_tokens;
insert into block_tokens select * from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',true);
select is((select status from public.preview_couple_invitation((select token from block_tokens))),
 'invalid','blocked pair cannot preview invitation');
select is(public.accept_couple_invitation((select token from block_tokens)),
 'invalid','blocked pair cannot accept invitation');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f3',true);
insert into public.profiles(user_id,display_name) values(auth.uid(),'Third');
select is((select status from public.preview_couple_invitation((select token from block_tokens))),
 'valid','unrelated participant can preview invitation');
select is(public.accept_couple_invitation((select token from block_tokens)),
 'accepted','unrelated participant can accept invitation');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)',(select id from block_tokens)),
 'unrelated participant can bind');
select lives_ok('select public.unbind_couple()','unrelated couple can unbind');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',true);
select lives_ok(
 $$select public.unblock_partner('00000000-0000-0000-0000-0000000000f2')$$,
 'blocker can remove their own block'
);
select is((select count(*) from public.my_partner_blocks()),0::bigint,'unblocking removes entry');
delete from block_tokens;
insert into block_tokens select * from public.create_couple_invitation();
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',true);
select is(public.accept_couple_invitation((select token from block_tokens)),
 'accepted','unblocking permits a new mutual invitation');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f1',true);
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)',(select id from block_tokens)),
 'unblocking does not bypass mutual confirmation');
select * from finish();
rollback;

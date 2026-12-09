begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, aud, role, created_at, updated_at, email_confirmed_at)
values
 ('00000000-0000-0000-0000-000000000031', 'creator@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000032', 'recipient@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000033', 'other@example.test', 'authenticated', 'authenticated', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000034', 'unverified@example.test', 'authenticated', 'authenticated', now(), now(), null);
create temporary table tokens (id uuid, token text);
grant all on tokens to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000031', true);
select throws_ok('select public.create_couple_invitation()', 'P0001', 'profile required', 'invitation requires creator profile');
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Creator');
insert into tokens select * from public.create_couple_invitation();
select is((select count(*) from public.my_couple_invitations()), 1::bigint, 'creator sees own pending invitation');
select is((select status from public.preview_couple_invitation((select token from tokens))), 'invalid', 'creator cannot preview own invitation');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000032', true);
select throws_ok(format('select public.accept_couple_invitation(%L)', (select token from tokens)), 'P0001', 'profile required', 'acceptance requires recipient profile');
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Recipient');
select is((select creator_name from public.preview_couple_invitation((select token from tokens))), 'Creator', 'token holder sees creator display name');
select is((select status from public.preview_couple_invitation('bad')), 'invalid', 'invalid token reveals no identity');
select is(public.accept_couple_invitation((select token from tokens)), 'accepted', 'recipient accepts');
select is((select partner_name from public.my_couple_invitations()), 'Creator', 'recipient sees creator while waiting');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000033', true);
select is((select count(*) from public.my_couple_invitations()), 0::bigint, 'unrelated user cannot list invitation');
select throws_ok(format('select public.reject_couple_invitation(%L::uuid)', (select id from tokens)), 'P0001', 'invitation cannot be rejected', 'unrelated user cannot reject invitation');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000031', true);
select is((select partner_name from public.my_couple_invitations()), 'Recipient', 'creator sees accepted participant display name');
select lives_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from tokens)), 'creator confirms');
select is((select partner_name from public.my_couple()), 'Recipient', 'couple endpoint shows active partner');
select lives_ok('select public.unbind_couple()', 'participant independently leaves');
select is((select count(*) from public.my_couple()), 0::bigint, 'former partner loses couple endpoint access');

delete from tokens;
insert into tokens select * from public.create_couple_invitation();
reset role;
update private.invitations set expires_at = now() - interval '1 second'
  where id = (select id from tokens);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000032', true);
select is((select status from public.preview_couple_invitation((select token from tokens))), 'expired', 'expired preview is identified');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000031', true);
select public.cancel_couple_invitation((select id from tokens));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000032', true);
select is((select status from public.preview_couple_invitation((select token from tokens))), 'invalid', 'cancelled preview cannot reveal identity');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000031', true);
delete from tokens;
insert into tokens select * from public.create_couple_invitation();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000032', true);
select public.accept_couple_invitation((select token from tokens));
select lives_ok(format('select public.reject_couple_invitation(%L::uuid)', (select id from tokens)), 'recipient may reject accepted invitation');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000031', true);
select throws_ok(format('select public.confirm_couple_invitation(%L::uuid)', (select id from tokens)), 'P0001', 'invitation cannot be confirmed', 'rejected invitation cannot be confirmed');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000034', true);
select throws_ok('select * from public.preview_couple_invitation(''bad'')', 'P0001', 'verified account required', 'unverified account cannot preview');
reset role;
set local role anon;
select throws_ok('select * from public.my_couple()', '42501', null, 'anonymous account cannot query couple view');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000033', true);
insert into public.profiles (user_id, display_name) values (auth.uid(), 'Other');
select is(
  (select status from (
    select (public.preview_couple_invitation('bad')).status as status, n
    from generate_series(1, 21) as n
  ) attempts order by n desc limit 1),
  'rate_limited', 'previews share the per-account attempt limit'
);

select * from finish();
rollback;

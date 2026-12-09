begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, aud, role, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000021', 'unverified@example.test', 'authenticated', 'authenticated', now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
select is(public.is_verified_account(), false, 'unverified email is not eligible');
select throws_ok(
  'insert into public.profiles (user_id, display_name) values (auth.uid(), ''Unverified'')',
  '42501', null, 'unverified account cannot create a profile'
);
select throws_ok('select public.create_couple_invitation()', 'P0001', 'verified account required', 'unverified account cannot create invitations');
select throws_ok('select public.accept_couple_invitation(''bad'')', 'P0001', 'verified account required', 'unverified account cannot accept invitations');
select throws_ok('select public.pending_couple_invitations()', 'P0001', 'verified account required', 'unverified account cannot list invitations');
select throws_ok('select public.confirm_couple_invitation(''00000000-0000-0000-0000-000000000022'')', 'P0001', 'verified account required', 'unverified account cannot confirm invitations');
select throws_ok('select public.cancel_couple_invitation(''00000000-0000-0000-0000-000000000022'')', 'P0001', 'verified account required', 'unverified account cannot cancel invitations');
select throws_ok('select public.unbind_couple()', 'P0001', 'verified account required', 'unverified account cannot unbind couples');
select throws_ok('select private.create_couple_invitation()', '42501', null, 'authenticated account cannot bypass verification through the private schema');
select is((select count(*) from public.couples), 0::bigint, 'unverified account cannot read couples');
select * from finish();
rollback;

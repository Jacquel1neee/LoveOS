begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into private.beta_signup_allowlist (email) values ('allowed@example.test');

select ok(
  has_function_privilege('supabase_auth_admin', 'public.before_beta_user_created(jsonb)', 'execute'),
  'Auth can execute the hook'
);
select is(
  public.before_beta_user_created('{"user":{"email":"ALLOWED@example.test","app_metadata":{"provider":"email"}}}'::jsonb),
  '{}'::jsonb, 'allowlisted email can register'
);
select is(
  public.before_beta_user_created('{"user":{"email":"allowed@example.test","app_metadata":{"provider":"google"}}}'::jsonb),
  '{}'::jsonb, 'allowlisted Google email can register'
);
select is(
  public.before_beta_user_created('{"user":{"email":"other@example.test","app_metadata":{"provider":"email"}}}'::jsonb) #>> '{error,http_code}',
  '403', 'unlisted email is rejected'
);
select is(
  public.before_beta_user_created('{"user":{"email":"allowed@example.test","is_anonymous":true,"app_metadata":{"provider":"email"}}}'::jsonb) #>> '{error,http_code}',
  '403', 'anonymous registration is rejected'
);
select is(
  public.before_beta_user_created('{"user":{"email":"allowed@example.test","app_metadata":{"provider":"github"}}}'::jsonb) #>> '{error,http_code}',
  '403', 'unapproved provider is rejected'
);
select is(
  public.before_beta_user_created('{}'::jsonb) #>> '{error,http_code}',
  '403', 'missing user is rejected'
);

reset role;
set local role authenticated;
select throws_ok(
  $$select public.manage_beta_signup_allowlist('attacker@example.test', true)$$,
  '42501', null, 'authenticated users cannot change allowlist'
);
select throws_ok(
  $$select public.before_beta_user_created('{}'::jsonb)$$,
  '42501', null, 'authenticated users cannot call hook'
);
select throws_ok(
  $$select * from private.beta_signup_allowlist$$,
  '42501', null, 'authenticated users cannot read allowlist'
);

reset role;
set local role service_role;
select lives_ok(
  $$select public.manage_beta_signup_allowlist('SECOND@example.test', true)$$,
  'service role can add an address'
);
select lives_ok(
  $$select public.manage_beta_signup_allowlist('second@example.test', false)$$,
  'service role can remove an address'
);
select throws_ok(
  $$select public.manage_beta_signup_allowlist('not-an-email', true)$$,
  'P0001', 'invalid allowlist entry', 'invalid addresses are rejected'
);
select * from finish();
rollback;

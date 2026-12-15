begin;
create extension if not exists pgtap with schema extensions;
select plan(4);
-- This suite checks the deployed function's structure. Real session-user behavior
-- is tested separately by tests/integration/run_public_google_sessions.py.
select ok(position('public_google' in prosrc)>0,'public Google authorization branch installed') from pg_proc where oid='public.is_verified_account()'::regprocedure;
select ok(position('auth.sessions' in prosrc)>0,'live session requirement retained') from pg_proc where oid='public.is_verified_account()'::regprocedure;
select ok(position('private.beta_signup_allowlist' in prosrc)>0,'legacy allowlist retained') from pg_proc where oid='public.is_verified_account()'::regprocedure;
select ok(prosecdef and provolatile='s' and prorettype='boolean'::regtype,'verified-account signature retained') from pg_proc where oid='public.is_verified_account()'::regprocedure;
select * from finish();
rollback;

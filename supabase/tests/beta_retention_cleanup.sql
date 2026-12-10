begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,aud,role,created_at,updated_at,email_confirmed_at)
values ('00000000-0000-0000-0000-000000000120','retention@example.test',
  'authenticated','authenticated',now(),now(),now());
insert into private.account_deletion_challenges(id,user_id,created_at,expires_at)
values
 ('20000000-0000-0000-0000-000000000120','00000000-0000-0000-0000-000000000120',
  now() - interval '10 minutes',now() - interval '5 minutes'),
 ('20000000-0000-0000-0000-000000000121','00000000-0000-0000-0000-000000000120',
  now(),now() + interval '5 minutes');
insert into private.partner_reports(id,category,details,state,created_at,resolved_at)
values
 ('30000000-0000-0000-0000-000000000120','other','Old resolved','resolved',
  now() - interval '100 days',now() - interval '90 days'),
 ('30000000-0000-0000-0000-000000000121','other','Recent resolved','resolved',
  now() - interval '100 days',now() - interval '89 days'),
 ('30000000-0000-0000-0000-000000000122','other','Pending','pending',
  now() - interval '100 days',null);

set local role authenticated;
select throws_ok('select * from public.cleanup_private_beta_retention()',
  '42501',null,'client cannot invoke retention cleanup');
reset role;
set local role service_role;
select results_eq('select * from public.cleanup_private_beta_retention()',
  'select 1::bigint, 1::bigint','cleanup removes expired challenges and old resolved reports');
select results_eq('select * from public.cleanup_private_beta_retention()',
  'select 0::bigint, 0::bigint','cleanup is idempotent');
reset role;
select is((select count(*) from private.account_deletion_challenges
  where id='20000000-0000-0000-0000-000000000121'),
  1::bigint,'unexpired challenge remains');
select is((select count(*) from private.partner_reports
  where id='30000000-0000-0000-0000-000000000121'),
  1::bigint,'recently resolved report remains');
select is((select count(*) from private.partner_reports
  where id='30000000-0000-0000-0000-000000000122'),
  1::bigint,'pending report remains regardless of age');
select * from finish();
rollback;

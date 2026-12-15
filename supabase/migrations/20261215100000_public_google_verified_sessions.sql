-- Align the verified-account policy with the existing public Google signup hook.
-- Preserve email confirmation, non-anonymous users, live sessions, the old
-- allowlist path, and the existing postgres-only SQL test/administrative path.
-- Provider comes from server-managed auth.users.raw_app_meta_data, never user metadata.
do $$
declare old_definition text; new_definition text;
begin
  select pg_get_functiondef('public.is_verified_account()'::regprocedure) into old_definition;
  new_definition := replace(old_definition, $old$exists (
            select 1 from private.beta_signup_allowlist b
            where b.email = lower(btrim(u.email))
          )$old$, $new$(
            exists (
              select 1 from private.beta_signup_allowlist b
              where b.email = lower(btrim(u.email))
            ) or (
              u.raw_app_meta_data->>'provider' = 'google'
              and exists (
                select 1 from private.loveos_admission_config cfg
                where cfg.singleton and cfg.public_google
              )
            )
          )$new$);
  if new_definition = old_definition or old_definition not like '%session_user = ''postgres''%'
      or old_definition not like '%auth.sessions%' or old_definition not like '%email_confirmed_at%'
      or old_definition not like '%is_anonymous%' or old_definition like '%public_google%' then
    raise exception 'Unexpected verified-account definition; review before migration';
  end if;
  execute new_definition;
end $$;
notify pgrst,'reload schema';

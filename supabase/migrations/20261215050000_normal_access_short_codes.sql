-- Ordinary non-explicit features no longer require an adult declaration.
-- Preserve declarations, all existing authorization, and the Google hook ACL.
do $$
declare r record; removed integer := 0;
begin
  for r in select conname from pg_constraint
    where conrelid='private.loveos_admission_config'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%public_google%'
      and pg_get_constraintdef(oid) like '%gate_active%'
  loop
    execute format('alter table private.loveos_admission_config drop constraint %I',r.conname);
    removed := removed+1;
  end loop;
  if removed<>1 then raise exception 'Unexpected admission constraint'; end if;
end $$;
do $$
declare definition text; updated text;
begin
  select pg_get_functiondef('public.before_beta_user_created(jsonb)'::regprocedure) into definition;
  updated := replace(definition,'where singleton and gate_active and public_google','where singleton and public_google');
  if updated=definition then raise exception 'Unexpected Google hook definition'; end if;
  execute updated;
end $$;
update private.loveos_admission_config set gate_active=false where singleton;
-- Keep the age declaration endpoints for a future separately reviewed adult feature.
-- Do not enable explicit content or remove the existing verified-account checks.

-- A per-database secret preserves the original 256-bit-token validation path.
create table private.loveos_short_code_key (
  singleton boolean primary key default true check(singleton),
  secret bytea not null check(octet_length(secret)=32)
);
insert into private.loveos_short_code_key(secret) values(extensions.gen_random_bytes(32));
alter table private.loveos_short_code_key enable row level security;
revoke all on private.loveos_short_code_key from public,anon,authenticated;
create function private.loveos_short_token(code text)
returns text language sql stable security definer set search_path='' as $$
  select encode(extensions.hmac(convert_to(code,'UTF8'),secret,'sha256'),'hex')
  from private.loveos_short_code_key where singleton;
$$;
revoke all on function private.loveos_short_token(text) from public,anon,authenticated;

-- Preserve the full currently installed creation implementation, including later security checks.
do $$
declare definition text; updated text;
begin
  select pg_get_functiondef('public.create_couple_invitation()'::regprocedure) into definition;
  updated := replace(definition,'FUNCTION public.create_couple_invitation(', 'FUNCTION private.loveos_create_invitation_original(');
  if updated=definition then raise exception 'Unexpected create invitation definition'; end if;
  execute updated;
end $$;
revoke all on function private.loveos_create_invitation_original() from public,anon,authenticated;

create or replace function public.create_couple_invitation()
returns table(invitation_id uuid, invitation_token text)
language plpgsql security definer set search_path='' as $$
declare original record; code text; b integer; attempt integer; alphabet constant text := 'abcdefghijklmnopqrstuvwxyz0123456789';
begin
  select * into strict original from private.loveos_create_invitation_original();
  for attempt in 1..100 loop
    code := '';
    while char_length(code)<6 loop
      b := get_byte(extensions.gen_random_bytes(1),0);
      if b<252 then code:=code||substr(alphabet,(b%36)+1,1); end if;
    end loop;
    if code !~ '[a-z]' or code !~ '[0-9]' then continue; end if;
    begin
      update private.invitations i set token_hash=extensions.digest(private.loveos_short_token(code),'sha256'),
        expires_at=least(i.expires_at,now()+interval '15 minutes')
        where i.id=original.invitation_id and i.creator=auth.uid() and i.state='pending';
      if not found then raise exception 'Invitation creation failed'; end if;
      return query select original.invitation_id,code;
      return;
    exception when unique_violation then
      -- Never reuse a hash; retry with fresh random bytes.
      null;
    end;
  end loop;
  raise exception 'Unable to allocate invitation code';
end $$;
revoke all on function public.create_couple_invitation() from public,anon;
grant execute on function public.create_couple_invitation() to authenticated;

-- Keep the original acceptance body, including its format checks, intact.
do $$
declare definition text; updated text;
begin
  select pg_get_functiondef('public.accept_couple_invitation(text)'::regprocedure) into definition;
  updated:=replace(definition,'FUNCTION public.accept_couple_invitation(', 'FUNCTION private.loveos_accept_invitation_original(');
  if updated=definition or position('FUNCTION private.loveos_accept_invitation_original(' in updated)=0 then raise exception 'Unexpected accept invitation definition'; end if;
  execute updated;
end $$;
revoke all on function private.loveos_accept_invitation_original(text) from public,anon,authenticated;
create or replace function public.accept_couple_invitation(invitation_token text)
returns text language plpgsql security definer set search_path='' as $$
begin
  -- Do not bypass the original attempt counter, including for malformed input.
  if lower(btrim(invitation_token)) ~ '^[a-z0-9]{6}$' then
    return private.loveos_accept_invitation_original(private.loveos_short_token(lower(btrim(invitation_token))));
  end if;
  return private.loveos_accept_invitation_original(lower(btrim(invitation_token)));
end $$;
revoke all on function public.accept_couple_invitation(text) from public,anon;
grant execute on function public.accept_couple_invitation(text) to authenticated;
notify pgrst,'reload schema';

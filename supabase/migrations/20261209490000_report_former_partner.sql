create table private.former_partner_references (
  owner_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  ended_at timestamptz not null default now(),
  primary key (owner_id, partner_id),
  check (owner_id <> partner_id)
);
revoke all on private.former_partner_references from public, anon, authenticated;

create function private.capture_former_partners()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.former_partner_references (owner_id, partner_id, display_name, ended_at)
  values
    (new.first_user, new.second_user,
      coalesce((select p.display_name from public.profiles p where p.user_id = new.second_user), ''), now()),
    (new.second_user, new.first_user,
      coalesce((select p.display_name from public.profiles p where p.user_id = new.first_user), ''), now())
  on conflict (owner_id, partner_id) do update
  set display_name = excluded.display_name, ended_at = excluded.ended_at;
  return new;
end;
$$;
revoke all on function private.capture_former_partners() from public, anon, authenticated;
create trigger capture_former_partners after update of status on public.couples
for each row when (old.status = 'active' and new.status = 'unbound')
execute function private.capture_former_partners();

create function public.my_former_partners()
returns table (partner_id uuid, display_name text, ended_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query select f.partner_id, f.display_name, f.ended_at
  from private.former_partner_references f where f.owner_id = auth.uid()
  order by f.ended_at desc;
end;
$$;
revoke all on function public.my_former_partners() from public, anon;
grant execute on function public.my_former_partners() to authenticated;

create or replace function public.report_partner(partner_id uuid, report_category text, report_details text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  report_id uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if partner_id is null or partner_id = actor
      or report_category is null or report_category not in ('harassment', 'coercion', 'privacy', 'other')
      or report_details is null or char_length(btrim(report_details)) not between 1 and 2000 then
    raise exception 'invalid report';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('partner-report:' || actor::text, 0)
  );
  if not exists (
    select 1 from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor and partner_id in (c.first_user, c.second_user)
  ) and not exists (
    select 1 from private.former_partner_references f
    where f.owner_id = actor and f.partner_id = report_partner.partner_id
  ) then raise exception 'partner unavailable'; end if;
  if (select count(*) from private.partner_reports r
      where r.reporter_id = actor and r.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'report limit reached';
  end if;
  insert into private.partner_reports (reporter_id, reported_id, category, details)
  values (actor, partner_id, report_category, btrim(report_details))
  returning id into report_id;
  return report_id;
end;
$$;

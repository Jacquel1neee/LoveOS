create table private.partner_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  reported_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('harassment', 'coercion', 'privacy', 'other')),
  details text not null check (char_length(btrim(details)) between 1 and 2000),
  state text not null default 'pending' check (state in ('pending', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table private.partner_reports enable row level security;
revoke all on private.partner_reports from public, anon, authenticated;

create function public.report_partner(partner_id uuid, report_category text, report_details text)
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
    select 1 from private.partner_blocks b
    where b.blocker_id = actor and b.blocked_id = partner_id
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

create function public.pending_partner_reports()
returns table (
  id uuid, reporter_id uuid, reported_id uuid, category text, details text, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.reporter_id, r.reported_id, r.category, r.details, r.created_at
  from private.partner_reports r where r.state = 'pending'
  order by r.created_at limit 100;
$$;

create function public.resolve_partner_report(report_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update private.partner_reports
  set state = 'resolved', resolved_at = now()
  where id = report_id and state = 'pending';
  if not found then raise exception 'pending report not found'; end if;
end;
$$;

revoke all on function public.report_partner(uuid, text, text) from public, anon;
revoke all on function public.pending_partner_reports() from public, anon, authenticated;
revoke all on function public.resolve_partner_report(uuid) from public, anon, authenticated;
grant execute on function public.report_partner(uuid, text, text) to authenticated;
grant execute on function public.pending_partner_reports() to service_role;
grant execute on function public.resolve_partner_report(uuid) to service_role;

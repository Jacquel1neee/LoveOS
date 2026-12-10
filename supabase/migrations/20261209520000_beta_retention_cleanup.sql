create index partner_reports_resolved_retention_idx
  on private.partner_reports (resolved_at)
  where state = 'resolved';

create function public.cleanup_private_beta_retention()
returns table (expired_challenges_deleted bigint, resolved_reports_deleted bigint)
language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.account_deletion_challenges c
  where c.expires_at <= now();
  get diagnostics expired_challenges_deleted = row_count;

  delete from private.partner_reports r
  where r.state = 'resolved'
    and r.resolved_at <= now() - interval '90 days';
  get diagnostics resolved_reports_deleted = row_count;

  return next;
end;
$$;

revoke all on function public.cleanup_private_beta_retention() from public, anon, authenticated;
grant execute on function public.cleanup_private_beta_retention() to service_role;

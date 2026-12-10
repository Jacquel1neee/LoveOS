create function public.delete_partner_report(report_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.partner_reports where id = report_id;
  if not found then raise exception 'report not found'; end if;
end;
$$;
revoke all on function public.delete_partner_report(uuid) from public, anon, authenticated;
grant execute on function public.delete_partner_report(uuid) to service_role;

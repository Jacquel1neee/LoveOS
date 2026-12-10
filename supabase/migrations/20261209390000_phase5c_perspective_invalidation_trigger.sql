create function private.invalidate_ai_requests_on_perspective_change()
returns trigger language plpgsql security definer set search_path=''
as $$
declare session_id_value uuid;
begin
  if tg_op='DELETE' then
    session_id_value:=old.session_id;
  else
    session_id_value:=new.session_id;
  end if;

  update public.ai_mediation_consents c
  set withdrawn_at=coalesce(c.withdrawn_at,now())
  where c.request_id in(
    select r.id
    from public.ai_mediation_requests r
    where r.session_id=session_id_value
      and r.state not in('completed','consent_withdrawn','cancelled')
  );

  update public.ai_mediation_requests r
  set state='consent_withdrawn',
      consent_withdrawn_at=now(),
      result=null,
      updated_at=now()
  where r.session_id=session_id_value
    and r.state not in('completed','consent_withdrawn','cancelled');

  if tg_op='DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.invalidate_ai_requests_on_perspective_change()
  from public,anon,authenticated;

create trigger invalidate_ai_requests_on_perspective_change
after insert or update or delete on public.repair_perspectives
for each row execute function private.invalidate_ai_requests_on_perspective_change();

create function private.lock_ai_request_couple()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform 1
  from public.couples c
  join private.active_members m on m.couple_id = c.id
  where c.id = new.couple_id and c.status = 'active'
    and m.user_id = auth.uid()
  for update of c;
  if not found then raise exception 'active couple required'; end if;
  return new;
end;
$$;

revoke all on function private.lock_ai_request_couple() from public, anon, authenticated;

create trigger lock_ai_request_couple
before insert on public.ai_mediation_requests
for each row execute function private.lock_ai_request_couple();

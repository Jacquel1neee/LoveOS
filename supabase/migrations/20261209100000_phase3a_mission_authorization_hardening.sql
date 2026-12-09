alter table public.mission_task_history
  add constraint mission_task_history_reason_size
  check (char_length(coalesce(details ->> 'reason', '')) <= 2000);

create or replace function public.expire_overdue_mission_tasks()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; item record; expired_count integer := 0;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then return 0; end if;
  if not public.can_perform_couple_action('mission.expire') then
    raise exception 'mission expiration is not permitted';
  end if;
  for item in
    update public.mission_tasks t set status = 'expired', updated_at = now()
      where t.couple_id = couple and t.status = 'published' and t.due_on < current_date
      returning t.id, t.couple_id
  loop
    perform private.record_mission_task_status(
      item.id, item.couple_id, actor, 'expire', 'published', 'expired', '{}'::jsonb
    );
    expired_count := expired_count + 1;
  end loop;
  return expired_count;
end;
$$;

revoke all on function public.expire_overdue_mission_tasks() from public, anon;
grant execute on function public.expire_overdue_mission_tasks() to authenticated;

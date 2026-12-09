create or replace function public.propose_couple_game_resume()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; proposal uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select m.couple_id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor and m.game_paused for update of c;
  if couple is null then raise exception 'your participation is not paused'; end if;
  update private.couple_resume_proposals set state = 'expired', decided_at = now()
    where couple_id = couple and proposed_by = actor and state = 'pending' and expires_at <= now();
  if exists (select 1 from private.couple_resume_proposals
      where couple_id = couple and proposed_by = actor and state = 'pending') then
    raise exception 'resume proposal already pending';
  end if;
  insert into private.couple_resume_proposals(couple_id, proposed_by)
    values (couple, actor) returning id into proposal;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, 'resume_proposed');
  return proposal;
end;
$$;

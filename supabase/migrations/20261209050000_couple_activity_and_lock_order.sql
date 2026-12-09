create or replace function public.decide_couple_modes(proposal_id uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; proposal private.couple_mode_proposals%rowtype;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select p.couple_id into couple from private.couple_mode_proposals p where p.id = proposal_id;
  if couple is null then raise exception 'proposal cannot be decided'; end if;
  perform 1 from public.couples c
    join private.active_members m on m.couple_id = c.id and m.user_id = actor
    where c.id = couple and c.status = 'active' for update of c;
  if not found then raise exception 'proposal cannot be decided'; end if;
  select p.* into proposal from private.couple_mode_proposals p
    where p.id = proposal_id and p.couple_id = couple for update;
  if not found or proposal.state <> 'pending' or proposal.expires_at <= now()
      or proposal.proposed_by = actor then raise exception 'proposal cannot be decided'; end if;
  if approve then
    update public.couples set active_modes = proposal.modes,
      permission_lead = proposal.permission_lead,
      custom_mode_name = proposal.custom_mode_name where id = couple;
  end if;
  update private.couple_mode_proposals set state = case when approve then 'accepted' else 'rejected' end,
    decided_at = now() where id = proposal_id;
  update private.couple_mode_proposals set state = 'superseded', decided_at = now()
    where couple_id = couple and id <> proposal_id and state = 'pending';
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, case when approve then 'modes_accepted' else 'modes_rejected' end);
end;
$$;

create or replace function public.decide_couple_game_resume(proposal_id uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; proposal private.couple_resume_proposals%rowtype;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select r.couple_id into couple from private.couple_resume_proposals r where r.id = proposal_id;
  if couple is null then raise exception 'resume proposal cannot be decided'; end if;
  perform 1 from public.couples c
    join private.active_members m on m.couple_id = c.id and m.user_id = actor
    where c.id = couple and c.status = 'active' for update of c;
  if not found then raise exception 'resume proposal cannot be decided'; end if;
  select r.* into proposal from private.couple_resume_proposals r
    where r.id = proposal_id and r.couple_id = couple for update;
  if not found or proposal.proposed_by = actor or proposal.state <> 'pending'
      or proposal.expires_at <= now() then raise exception 'resume proposal cannot be decided'; end if;
  if approve then
    update private.active_members set game_paused = false, game_pause_reason = null, game_paused_at = null
      where user_id = proposal.proposed_by and couple_id = couple;
  end if;
  update private.couple_resume_proposals set state = case when approve then 'accepted' else 'rejected' end,
    decided_at = now() where id = proposal_id;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, case when approve then 'resume_accepted' else 'resume_rejected' end);
end;
$$;

create function public.my_couple_resume_proposals()
returns table (id uuid, proposed_by_me boolean, state text, expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select m.couple_id into couple from private.active_members m where m.user_id = auth.uid();
  if couple is null then return; end if;
  return query select r.id, r.proposed_by = auth.uid(),
    case when r.state = 'pending' and r.expires_at <= now() then 'expired' else r.state end,
    r.expires_at from private.couple_resume_proposals r
    where r.couple_id = couple order by r.created_at desc limit 20;
end;
$$;

create function public.my_couple_activity()
returns table (event_type text, actor_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select m.couple_id into couple from private.active_members m where m.user_id = auth.uid();
  if couple is null then return; end if;
  return query select e.event_type, p.display_name, e.created_at
    from private.couple_activity_events e
    join public.profiles p on p.user_id = e.actor_id
    where e.couple_id = couple order by e.created_at desc limit 20;
end;
$$;

revoke all on function public.my_couple_resume_proposals() from public, anon;
revoke all on function public.my_couple_activity() from public, anon;
grant execute on function public.my_couple_resume_proposals() to authenticated;
grant execute on function public.my_couple_activity() to authenticated;

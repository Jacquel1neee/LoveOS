alter table public.couples add constraint couples_permission_modes_exclusive check (
  not (
    (active_modes @> array['princess']::text[] and active_modes && array['prince', 'equal']::text[])
    or (active_modes @> array['prince']::text[] and active_modes @> array['equal']::text[])
  )
);
alter table private.couple_mode_proposals add constraint couple_mode_permission_modes_exclusive check (
  not (
    (modes @> array['princess']::text[] and modes && array['prince', 'equal']::text[])
    or (modes @> array['prince']::text[] and modes @> array['equal']::text[])
  )
);

create or replace function public.propose_couple_modes(
  new_modes text[], new_permission_lead uuid default null, new_custom_mode_name text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; proposal uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if new_modes is null or cardinality(new_modes) > 10
      or not (new_modes <@ array['sweet', 'mission', 'princess', 'prince', 'equal', 'rpg', 'long_distance', 'married', 'repair', 'custom']::text[])
      or new_modes @> array['princess', 'prince']::text[]
      or ((new_modes && array['princess', 'prince']::text[]) <> (new_permission_lead is not null))
      or (
        ((new_modes @> array['princess']::text[]) and new_modes && array['prince', 'equal']::text[])
        or ((new_modes @> array['prince']::text[]) and new_modes @> array['equal']::text[])
      )
      or (new_custom_mode_name is not null and char_length(btrim(new_custom_mode_name)) not between 1 and 60)
      or (new_modes @> array['custom']::text[] and new_custom_mode_name is null) then
    raise exception 'invalid mode configuration';
  end if;
  select m.couple_id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  if new_permission_lead is not null and not exists (
    select 1 from private.active_members where couple_id = couple and user_id = new_permission_lead
  ) then raise exception 'permission lead must be a couple member'; end if;
  update private.couple_mode_proposals set state = case
      when expires_at <= now() then 'expired' else 'superseded' end,
    decided_at = now()
    where couple_id = couple and state = 'pending';
  insert into private.couple_mode_proposals(couple_id, proposed_by, modes, permission_lead, custom_mode_name)
    values (couple, actor, new_modes, new_permission_lead, nullif(btrim(new_custom_mode_name), ''))
    returning id into proposal;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, 'modes_proposed');
  return proposal;
end;
$$;

create or replace function private.unbind_couple()
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); current_couple public.couples%rowtype;
begin
  if actor is null then raise exception 'authentication required'; end if;
  select c.* into current_couple from public.couples c
    join private.active_members m on m.couple_id = c.id
    where m.user_id = actor for update of c;
  if not found then raise exception 'no active couple'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(current_couple.first_user::text, current_couple.second_user::text), 0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(greatest(current_couple.first_user::text, current_couple.second_user::text), 0));
  update public.couples set status = 'unbound', unbound_at = now() where id = current_couple.id;
  update private.couple_mode_proposals set state = 'cancelled', decided_at = now()
    where couple_id = current_couple.id and state = 'pending';
  update private.couple_resume_proposals set state = 'cancelled', decided_at = now()
    where couple_id = current_couple.id and state = 'pending';
  delete from private.active_members where couple_id = current_couple.id;
  update private.invitations set state = 'cancelled' where state in ('pending', 'accepted')
    and (creator in (current_couple.first_user, current_couple.second_user)
      or accepted_by in (current_couple.first_user, current_couple.second_user));
end;
$$;

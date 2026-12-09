alter table public.couples
  add column couple_name text not null default 'Our space'
    check (char_length(btrim(couple_name)) between 1 and 80),
  add column relationship_start_date date,
  add column anniversary_date date,
  add column shared_theme text not null default 'rose'
    check (shared_theme in ('rose', 'ocean', 'lavender', 'system')),
  add column active_modes text[] not null default '{}',
  add column permission_lead uuid references auth.users(id) on delete set null,
  add column custom_mode_name text
    check (custom_mode_name is null or char_length(btrim(custom_mode_name)) between 1 and 60),
  add constraint couples_valid_modes check (
    active_modes <@ array['sweet', 'mission', 'princess', 'prince', 'equal', 'rpg', 'long_distance', 'married', 'repair', 'custom']::text[]
    and not (active_modes @> array['princess', 'prince']::text[])
    and ((active_modes && array['princess', 'prince']::text[]) = (permission_lead is not null))
    and (not (active_modes @> array['custom']::text[]) or custom_mode_name is not null)
  ),
  add constraint couples_permission_lead_is_member check (
    permission_lead is null or permission_lead in (first_user, second_user)
  );

alter table private.active_members
  add column game_paused boolean not null default false,
  add column game_pause_reason text
    check (game_pause_reason is null or char_length(game_pause_reason) <= 280),
  add column game_paused_at timestamptz;

create table private.couple_member_settings (
  user_id uuid primary key references private.active_members(user_id) on delete cascade,
  nickname_for_partner text check (nickname_for_partner is null or char_length(nickname_for_partner) <= 60),
  role_label text check (role_label is null or char_length(role_label) <= 40),
  updated_at timestamptz not null default now()
);

create table private.couple_mode_proposals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  modes text[] not null,
  permission_lead uuid references auth.users(id) on delete set null,
  custom_mode_name text,
  state text not null default 'pending'
    check (state in ('pending', 'accepted', 'rejected', 'cancelled', 'expired', 'superseded')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  decided_at timestamptz,
  check (modes <@ array['sweet', 'mission', 'princess', 'prince', 'equal', 'rpg', 'long_distance', 'married', 'repair', 'custom']::text[]),
  check (not (modes @> array['princess', 'prince']::text[])),
  check (((modes && array['princess', 'prince']::text[]) = (permission_lead is not null))),
  check (custom_mode_name is null or char_length(btrim(custom_mode_name)) between 1 and 60),
  check (not (modes @> array['custom']::text[]) or custom_mode_name is not null)
);
create unique index couple_mode_one_pending_per_couple
  on private.couple_mode_proposals(couple_id) where state = 'pending';

create table private.couple_resume_proposals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  proposed_by uuid not null references auth.users(id) on delete cascade,
  state text not null default 'pending'
    check (state in ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  decided_at timestamptz
);
create unique index couple_resume_one_pending_per_member
  on private.couple_resume_proposals(couple_id, proposed_by) where state = 'pending';

create table private.couple_activity_events (
  id bigint generated always as identity primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('game_paused', 'resume_proposed', 'resume_accepted', 'resume_rejected', 'modes_proposed', 'modes_accepted', 'modes_rejected')),
  created_at timestamptz not null default now()
);
revoke all on all tables in schema private from public, anon, authenticated;

create function public.get_couple_settings()
returns table (
  couple_id uuid, couple_name text, relationship_start_date date, anniversary_date date,
  shared_theme text, nickname_for_partner text, role_label text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  return query
    select c.id, c.couple_name, c.relationship_start_date, c.anniversary_date, c.shared_theme,
      ms.nickname_for_partner, ms.role_label
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    left join private.couple_member_settings ms on ms.user_id = auth.uid()
    where m.user_id = auth.uid();
end;
$$;

create function public.update_couple_settings(
  new_couple_name text, new_relationship_start_date date, new_anniversary_date date,
  new_shared_theme text, new_nickname_for_partner text, new_role_label text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if new_couple_name is null or char_length(btrim(new_couple_name)) not between 1 and 80
      or new_shared_theme not in ('rose', 'ocean', 'lavender', 'system')
      or (new_nickname_for_partner is not null and char_length(new_nickname_for_partner) > 60)
      or (new_role_label is not null and char_length(new_role_label) > 40)
      or (new_relationship_start_date is not null and new_relationship_start_date > current_date + 366)
      or (new_anniversary_date is not null and new_anniversary_date < date '1900-01-01') then
    raise exception 'invalid couple settings';
  end if;
  select m.couple_id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  update public.couples set couple_name = btrim(new_couple_name),
    relationship_start_date = new_relationship_start_date,
    anniversary_date = new_anniversary_date, shared_theme = new_shared_theme
    where id = couple;
  insert into private.couple_member_settings(user_id, nickname_for_partner, role_label)
    values (actor, nullif(btrim(new_nickname_for_partner), ''), nullif(btrim(new_role_label), ''))
    on conflict (user_id) do update set
      nickname_for_partner = excluded.nickname_for_partner,
      role_label = excluded.role_label, updated_at = now();
end;
$$;

create function public.my_mode_proposals()
returns table (
  id uuid, proposed_by_me boolean, proposer_name text, modes text[],
  permission_lead_is_me boolean, custom_mode_name text, state text, expires_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select m.couple_id into couple from private.active_members m where m.user_id = auth.uid();
  if couple is null then return; end if;
  return query select p.id, p.proposed_by = auth.uid(), pr.display_name, p.modes,
    p.permission_lead = auth.uid(), p.custom_mode_name,
    case when p.state = 'pending' and p.expires_at <= now() then 'expired' else p.state end,
    p.expires_at
    from private.couple_mode_proposals p
    left join public.profiles pr on pr.user_id = p.proposed_by
    where p.couple_id = couple
    order by p.created_at desc limit 20;
end;
$$;

create function public.propose_couple_modes(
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
  update private.couple_mode_proposals set state = 'superseded', decided_at = now()
    where couple_id = couple and state = 'pending';
  insert into private.couple_mode_proposals(couple_id, proposed_by, modes, permission_lead, custom_mode_name)
    values (couple, actor, new_modes, new_permission_lead, nullif(btrim(new_custom_mode_name), ''))
    returning id into proposal;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, 'modes_proposed');
  return proposal;
end;
$$;

create function public.decide_couple_modes(proposal_id uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); proposal private.couple_mode_proposals%rowtype;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select p.* into proposal from private.couple_mode_proposals p
    join private.active_members m on m.couple_id = p.couple_id and m.user_id = actor
    join public.couples c on c.id = p.couple_id and c.status = 'active'
    where p.id = proposal_id for update of p, c;
  if not found or proposal.state <> 'pending' or proposal.expires_at <= now()
      or proposal.proposed_by = actor then raise exception 'proposal cannot be decided'; end if;
  if approve then
    update public.couples set active_modes = proposal.modes,
      permission_lead = proposal.permission_lead,
      custom_mode_name = proposal.custom_mode_name
      where id = proposal.couple_id;
  end if;
  update private.couple_mode_proposals set state = case when approve then 'accepted' else 'rejected' end,
    decided_at = now() where id = proposal_id;
  update private.couple_mode_proposals set state = 'superseded', decided_at = now()
    where couple_id = proposal.couple_id and id <> proposal_id and state = 'pending';
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (proposal.couple_id, actor, case when approve then 'modes_accepted' else 'modes_rejected' end);
end;
$$;

create function public.cancel_couple_mode_proposal(proposal_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  update private.couple_mode_proposals p set state = 'cancelled', decided_at = now()
    where p.id = proposal_id and p.proposed_by = actor and p.state = 'pending'
      and exists (select 1 from private.active_members m where m.couple_id = p.couple_id and m.user_id = actor);
  if not found then raise exception 'proposal cannot be cancelled'; end if;
end;
$$;

create function public.pause_couple_game(reason text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  if reason is not null and char_length(reason) > 280 then raise exception 'pause reason too long'; end if;
  update private.active_members m set game_paused = true,
    game_pause_reason = nullif(btrim(reason), ''), game_paused_at = now()
    from public.couples c where m.user_id = actor and c.id = m.couple_id and c.status = 'active'
    returning m.couple_id into couple;
  if couple is null then raise exception 'active couple required'; end if;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (couple, actor, 'game_paused');
end;
$$;

create function public.propose_couple_game_resume()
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

create function public.my_couple_game_state()
returns table (
  my_paused boolean, partner_paused boolean, game_paused boolean,
  pause_reason text, pending_resume_id uuid, resume_proposed_by_me boolean,
  resume_expires_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; partner uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select m.couple_id into couple from private.active_members m
    where m.user_id = actor;
  if couple is null then return; end if;
  select m.user_id into partner from private.active_members m
    where m.couple_id = couple and m.user_id <> actor;
  return query
    select own.game_paused, coalesce(other.game_paused, false),
      own.game_paused or coalesce(other.game_paused, false), own.game_pause_reason,
      rp.id, rp.proposed_by = actor, rp.expires_at
    from private.active_members own
    left join private.active_members other on other.user_id = partner and other.couple_id = couple
    left join lateral (
      select r.id, r.proposed_by, r.expires_at from private.couple_resume_proposals r
      where r.couple_id = couple and r.state = 'pending' and r.expires_at > now()
      order by r.created_at desc limit 1
    ) rp on true
    where own.user_id = actor and own.couple_id = couple;
end;
$$;

create function public.decide_couple_game_resume(proposal_id uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); proposal private.couple_resume_proposals%rowtype;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select r.* into proposal from private.couple_resume_proposals r
    join private.active_members m on m.couple_id = r.couple_id and m.user_id = actor
    join public.couples c on c.id = r.couple_id and c.status = 'active'
    where r.id = proposal_id for update of r, c;
  if not found or proposal.proposed_by = actor or proposal.state <> 'pending'
      or proposal.expires_at <= now() then raise exception 'resume proposal cannot be decided'; end if;
  if approve then
    update private.active_members set game_paused = false, game_pause_reason = null, game_paused_at = null
      where user_id = proposal.proposed_by and couple_id = proposal.couple_id;
  end if;
  update private.couple_resume_proposals set state = case when approve then 'accepted' else 'rejected' end,
    decided_at = now() where id = proposal_id;
  insert into private.couple_activity_events(couple_id, actor_id, event_type)
    values (proposal.couple_id, actor, case when approve then 'resume_accepted' else 'resume_rejected' end);
end;
$$;

create function public.cancel_couple_game_resume(proposal_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  update private.couple_resume_proposals r set state = 'cancelled', decided_at = now()
    where r.id = proposal_id and r.proposed_by = actor and r.state = 'pending'
      and exists (select 1 from private.active_members m where m.couple_id = r.couple_id and m.user_id = actor);
  if not found then raise exception 'resume proposal cannot be cancelled'; end if;
end;
$$;

create function public.can_perform_couple_action(action text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; peer_paused boolean; modes text[]; lead uuid;
begin
  if not public.is_verified_account() then return false; end if;
  select m.couple_id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor;
  if couple is null then return false; end if;
  if action not in ('mission.create', 'mission.assign', 'mission.accept', 'mission.submit',
      'mission.review', 'mission.rate', 'reward.create', 'reward.manage', 'reward.redeem',
      'rule.propose', 'violation.report', 'punishment.propose', 'repair.initiate') then
    return false;
  end if;
  select c.active_modes, c.permission_lead into modes, lead from public.couples c where c.id = couple;
  select exists (select 1 from private.active_members m where m.couple_id = couple and m.user_id <> actor and m.game_paused)
    into peer_paused;
  if exists (select 1 from private.active_members m where m.user_id = actor and m.game_paused) or peer_paused then
    return false;
  end if;
  if action like 'mission.%' or action like 'reward.%' then
    if not ('mission' = any(modes) or 'rpg' = any(modes)) then return false; end if;
    if lead is null then return true; end if;
    if action in ('mission.create', 'mission.assign', 'mission.review', 'mission.rate', 'reward.create', 'reward.manage') then
      return lead = actor;
    end if;
    return true;
  end if;
  if action = 'repair.initiate' then return 'repair' = any(modes); end if;
  return true;
end;
$$;

revoke all on function public.get_couple_settings() from public, anon;
revoke all on function public.update_couple_settings(text, date, date, text, text, text) from public, anon;
revoke all on function public.my_mode_proposals() from public, anon;
revoke all on function public.propose_couple_modes(text[], uuid, text) from public, anon;
revoke all on function public.decide_couple_modes(uuid, boolean) from public, anon;
revoke all on function public.cancel_couple_mode_proposal(uuid) from public, anon;
revoke all on function public.pause_couple_game(text) from public, anon;
revoke all on function public.propose_couple_game_resume() from public, anon;
revoke all on function public.my_couple_game_state() from public, anon;
revoke all on function public.decide_couple_game_resume(uuid, boolean) from public, anon;
revoke all on function public.cancel_couple_game_resume(uuid) from public, anon;
revoke all on function public.can_perform_couple_action(text) from public, anon;
grant execute on function public.get_couple_settings() to authenticated;
grant execute on function public.update_couple_settings(text, date, date, text, text, text) to authenticated;
grant execute on function public.my_mode_proposals() to authenticated;
grant execute on function public.propose_couple_modes(text[], uuid, text) to authenticated;
grant execute on function public.decide_couple_modes(uuid, boolean) to authenticated;
grant execute on function public.cancel_couple_mode_proposal(uuid) to authenticated;
grant execute on function public.pause_couple_game(text) to authenticated;
grant execute on function public.propose_couple_game_resume() to authenticated;
grant execute on function public.my_couple_game_state() to authenticated;
grant execute on function public.decide_couple_game_resume(uuid, boolean) to authenticated;
grant execute on function public.cancel_couple_game_resume(uuid) to authenticated;
grant execute on function public.can_perform_couple_action(text) to authenticated;

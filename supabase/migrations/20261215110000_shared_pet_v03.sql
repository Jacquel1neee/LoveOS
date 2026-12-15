-- V0.3 shared pet, additive columns on the existing retained/deleted couple play row.
alter table private.couple_play
  add column pet_species text check (pet_species in ('cat','dog','rabbit','spirit')),
  add column pet_name text check (char_length(btrim(pet_name)) between 1 and 24),
  add column pet_proposed_species text check (pet_proposed_species in ('cat','dog','rabbit','spirit')),
  add column pet_proposed_name text check (char_length(btrim(pet_proposed_name)) between 1 and 24),
  add column pet_proposed_by integer check (pet_proposed_by in (1,2)),
  add column pet_last_a text check (pet_last_a in ('feed','wash','play')),
  add column pet_last_b text check (pet_last_b in ('feed','wash','play')),
  add constraint pet_identity_complete check ((pet_species is null) = (pet_name is null)),
  add constraint pet_proposal_complete check ((pet_proposed_species is null) = (pet_proposed_name is null) and (pet_proposed_species is null) = (pet_proposed_by is null)),
  add constraint pet_no_adoption_proposal_after_adoption check (pet_species is null or pet_proposed_by is null);

create function public.get_couple_pet(p_couple_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare base jsonb; s private.couple_play%rowtype; slot integer;
begin
  -- Reuse the verified-account and active-couple checks in the existing RPC.
  base := public.get_couple_play(p_couple_id);
  slot := (base->>'self')::integer;
  select * into s from private.couple_play where couple_id=p_couple_id;
  return base || jsonb_build_object('species',s.pet_species,'name',s.pet_name,
    'proposalSpecies',s.pet_proposed_species,'proposalName',s.pet_proposed_name,
    'proposedByMe',coalesce(s.pet_proposed_by=slot,false),
    'lastMine',case when (base->>'cared')::boolean then case when slot=1 then s.pet_last_a else s.pet_last_b end end,
    'lastPartner',case when (base->>'partnerCared')::boolean then case when slot=1 then s.pet_last_b else s.pet_last_a end end);
end;
$$;

create function public.mutate_couple_pet(p_couple_id uuid,p_action text,p_species text,p_name text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cid uuid; slot integer; s private.couple_play%rowtype;
begin
  if not coalesce(public.is_verified_account(),false) then raise exception 'verified account required'; end if;
  select c.id,case when c.first_user=actor then 1 else 2 end into cid,slot
    from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
    where m.user_id=actor and actor in (c.first_user,c.second_user) for update of c;
  if cid is null or cid is distinct from p_couple_id then raise exception 'active couple required'; end if;
  if exists (select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'play paused'; end if;
  if p_action is null or p_action not in ('propose','accept','decline','cancel','feed','wash','play') then raise exception 'invalid pet action'; end if;
  insert into private.couple_play(couple_id) values(cid) on conflict do nothing;
  select * into s from private.couple_play where couple_id=cid for update;
  if p_revision is distinct from s.revision then raise exception 'stale play state'; end if;
  if p_action='propose' then
    if s.pet_species is not null or s.pet_proposed_by is not null then raise exception 'adoption unavailable'; end if;
    if p_species is null or p_species not in ('cat','dog','rabbit','spirit') or p_name is null or char_length(btrim(p_name)) not between 1 and 24 or p_name ~ '[[:cntrl:]]' then raise exception 'invalid pet identity'; end if;
    update private.couple_play set pet_proposed_species=p_species,pet_proposed_name=btrim(p_name),pet_proposed_by=slot,revision=revision+1 where couple_id=cid;
  elsif p_action in ('accept','decline','cancel') then
    if s.pet_proposed_by is null or s.pet_species is not null or (p_action='cancel' and s.pet_proposed_by<>slot) or (p_action<>'cancel' and s.pet_proposed_by=slot) then raise exception 'invalid adoption decision'; end if;
    update private.couple_play set pet_species=case when p_action='accept' then pet_proposed_species else pet_species end,
      pet_name=case when p_action='accept' then pet_proposed_name else pet_name end,
      pet_proposed_species=null,pet_proposed_name=null,pet_proposed_by=null,revision=revision+1 where couple_id=cid;
  else
    if s.pet_species is null then raise exception 'adopt pet first'; end if;
    -- Reuse the existing daily cap, revision and XP accounting. No LC changes.
    perform public.mutate_couple_play(cid,'care',null,p_revision);
    update private.couple_play set pet_last_a=case when slot=1 then p_action else pet_last_a end,
      pet_last_b=case when slot=2 then p_action else pet_last_b end where couple_id=cid;
  end if;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.get_couple_pet(uuid) from public, anon, authenticated;
revoke all on function public.mutate_couple_pet(uuid,text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.get_couple_pet(uuid),public.mutate_couple_pet(uuid,text,text,text,bigint) to authenticated;
notify pgrst,'reload schema';

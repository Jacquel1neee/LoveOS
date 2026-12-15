-- Additive, couple-scoped games. No wallet, auth, signup, or AI changes.
create table private.couple_play (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  board text not null default '.........' check (board ~ '^[.XO]{9}$'),
  starter integer not null default 1 check (starter in (1,2)),
  turn_slot integer not null default 1 check (turn_slot in (1,2)),
  winner integer not null default 0 check (winner between 0 and 3),
  revision bigint not null default 0 check (revision >= 0),
  pet_xp integer not null default 0 check (pet_xp >= 0),
  care_a date,
  care_b date
);
alter table private.couple_play enable row level security;
revoke all on private.couple_play from public, anon, authenticated;

create function public.get_couple_play(p_couple_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cid uuid;
  slot integer;
  s private.couple_play%rowtype;
  today date := (now() at time zone 'UTC')::date;
  paused boolean;
begin
  if not coalesce(public.is_verified_account(),false) then raise exception 'verified account required'; end if;
  select c.id, case when c.first_user = actor then 1 else 2 end into cid,slot
  from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
  where m.user_id=actor and actor in (c.first_user,c.second_user);
  if cid is null or cid is distinct from p_couple_id then raise exception 'active couple required'; end if;
  select coalesce(bool_or(game_paused),false) into paused from private.active_members where couple_id=cid;
  select * into s from private.couple_play where couple_id=cid;
  return jsonb_build_object('board',coalesce(s.board,'.........'),'turn',coalesce(s.turn_slot,1),
    'winner',coalesce(s.winner,0),'revision',coalesce(s.revision,0),'xp',coalesce(s.pet_xp,0),
    'self',slot,'paused',paused,'cared',coalesce((case when slot=1 then s.care_a else s.care_b end)=today,false),
    'partnerCared',coalesce((case when slot=1 then s.care_b else s.care_a end)=today,false));
end;
$$;

create function public.mutate_couple_play(p_couple_id uuid,p_action text,p_cell integer,p_revision bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid(); cid uuid; slot integer; s private.couple_play%rowtype;
  today date := (now() at time zone 'UTC')::date; symbol text; next_board text;
  outcome integer := 0; line integer[];
begin
  if not coalesce(public.is_verified_account(),false) then raise exception 'verified account required'; end if;
  select c.id,case when c.first_user=actor then 1 else 2 end into cid,slot
    from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
    where m.user_id=actor and actor in (c.first_user,c.second_user) for update of c;
  if cid is null or cid is distinct from p_couple_id then raise exception 'active couple required'; end if;
  if exists (select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'play paused'; end if;
  if p_action is null or p_action not in ('move','restart','care') then raise exception 'invalid play action'; end if;
  insert into private.couple_play(couple_id) values(cid) on conflict do nothing;
  select * into s from private.couple_play where couple_id=cid for update;
  if p_revision is distinct from s.revision then raise exception 'stale play state'; end if;
  if p_action='move' then
    if p_cell is null or p_cell not between 1 and 9 or s.winner<>0 or s.turn_slot<>slot then raise exception 'invalid move'; end if;
    if substring(s.board from p_cell for 1)<>'.' then raise exception 'cell occupied'; end if;
    symbol := case when slot=1 then 'X' else 'O' end;
    next_board := overlay(s.board placing symbol from p_cell for 1);
    foreach line slice 1 in array array[[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]] loop
      if substring(next_board from line[1] for 1)=symbol and substring(next_board from line[2] for 1)=symbol and substring(next_board from line[3] for 1)=symbol then outcome:=slot; exit; end if;
    end loop;
    if outcome=0 and strpos(next_board,'.')=0 then outcome:=3; end if;
    update private.couple_play set board=next_board,winner=outcome,turn_slot=3-slot,revision=revision+1 where couple_id=cid;
  elsif p_action='restart' then
    if s.winner=0 then raise exception 'finish game first'; end if;
    update private.couple_play set board='.........',winner=0,starter=3-s.starter,turn_slot=3-s.starter,revision=revision+1 where couple_id=cid;
  else
    if (case when slot=1 then s.care_a else s.care_b end)=today then raise exception 'already cared today'; end if;
    update private.couple_play set pet_xp=pet_xp+10,care_a=case when slot=1 then today else care_a end,
      care_b=case when slot=2 then today else care_b end,revision=revision+1 where couple_id=cid;
  end if;
  -- Read in the next request; never expose another couple's row or internal identifiers.
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.get_couple_play(uuid) from public, anon, authenticated;
revoke all on function public.mutate_couple_play(uuid,text,integer,bigint) from public, anon, authenticated;
grant execute on function public.get_couple_play(uuid), public.mutate_couple_play(uuid,text,integer,bigint) to authenticated;

-- Small shared journal, calendar, wishes and messages. No public feed or external AI.
create table private.couple_daily_entries (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  kind text not null check (kind in ('message','mood','wish','event')),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  event_on date,
  created_at timestamptz not null default now(),
  check ((kind='event')=(event_on is not null)),
  unique(author_id,request_id)
);
create index couple_daily_entries_recent on private.couple_daily_entries(couple_id,created_at desc,id);
alter table private.couple_daily_entries enable row level security;
revoke all on private.couple_daily_entries from public,anon,authenticated;

create function public.get_couple_daily(p_couple_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if not coalesce(public.is_verified_account(),false) or not exists (
    select 1 from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
    where m.user_id=actor and m.couple_id=p_couple_id and actor in(c.first_user,c.second_user)) then
    raise exception 'active couple required'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'body',e.body,'mine',e.author_id=actor,'eventOn',e.event_on,'createdAt',e.created_at) order by e.created_at desc,e.id)
    from (select * from private.couple_daily_entries where couple_id=p_couple_id order by created_at desc,id limit 200) e),'[]'::jsonb);
end $$;

create function public.add_couple_daily(p_couple_id uuid,p_kind text,p_body text,p_event_on date,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cid uuid; old private.couple_daily_entries%rowtype; result uuid;
begin
  if not coalesce(public.is_verified_account(),false) then raise exception 'active couple required'; end if;
  select c.id into cid from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
    where m.user_id=actor and m.couple_id=p_couple_id and actor in(c.first_user,c.second_user) for update of c;
  if cid is null then raise exception 'active couple required'; end if;
  if exists(select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'interaction paused'; end if;
  if p_request_id is null or p_kind is null or p_kind not in ('message','mood','wish','event') or p_body is null or char_length(btrim(p_body)) not between 1 and 500
    or (p_kind='event') is distinct from (p_event_on is not null) then raise exception 'invalid entry'; end if;
  select * into old from private.couple_daily_entries where author_id=actor and request_id=p_request_id;
  if found then
    if old.couple_id<>cid or old.kind<>p_kind or old.body<>btrim(p_body) or old.event_on is distinct from p_event_on then raise exception 'request mismatch'; end if;
    return old.id;
  end if;
  if (select count(*) from private.couple_daily_entries where author_id=actor and created_at>now()-interval '1 minute')>=12 then raise exception 'slow down'; end if;
  if (select count(*) from private.couple_daily_entries where couple_id=cid)>=200 then raise exception 'journal full; remove an old entry'; end if;
  insert into private.couple_daily_entries(couple_id,author_id,request_id,kind,body,event_on)
    values(cid,actor,p_request_id,p_kind,btrim(p_body),p_event_on) returning id into result;
  return result;
end $$;

create function public.remove_couple_daily(p_couple_id uuid,p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cid uuid;
begin
  if not coalesce(public.is_verified_account(),false) then raise exception 'active couple required'; end if;
  select c.id into cid from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
    where m.user_id=actor and m.couple_id=p_couple_id and actor in(c.first_user,c.second_user) for update of c;
  if cid is null then raise exception 'active couple required'; end if;
  delete from private.couple_daily_entries where id=p_id and couple_id=cid and author_id=actor;
  if not found then raise exception 'entry not found'; end if;
end $$;
revoke all on function public.get_couple_daily(uuid),public.add_couple_daily(uuid,text,text,date,uuid),public.remove_couple_daily(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_couple_daily(uuid),public.add_couple_daily(uuid,text,text,date,uuid),public.remove_couple_daily(uuid,uuid) to authenticated;

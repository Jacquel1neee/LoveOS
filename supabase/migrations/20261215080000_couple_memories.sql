-- Bounded, private ordinary-photo journal. Account/couple deletions cascade.
create table private.couple_memories (
 id uuid primary key,
 couple_id uuid not null references public.couples(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 jpeg bytea not null check(octet_length(jpeg) between 4 and 122880),
 created_at timestamptz not null default now()
);
create index couple_memories_recent on private.couple_memories(couple_id,created_at desc,id);
alter table private.couple_memories enable row level security;
revoke all on private.couple_memories from public,anon,authenticated;
create function private.loveos_memory_member(p_couple_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(public.is_verified_account(),false) and exists(
 select 1 from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active'
 where m.user_id=auth.uid() and m.couple_id=p_couple_id and auth.uid() in(c.first_user,c.second_user));
$$;
revoke all on function private.loveos_memory_member(uuid) from public,anon,authenticated;
create function public.list_couple_memories(p_couple_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'mine',m.author_id=auth.uid(),'createdAt',m.created_at) order by m.created_at desc,m.id) from private.couple_memories m where m.couple_id=p_couple_id),'[]'::jsonb);
end $$;
create function public.read_couple_memory(p_couple_id uuid,p_id uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare result text;
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 select replace(encode(jpeg,'base64'),E'\n','') into result from private.couple_memories where id=p_id and couple_id=p_couple_id;
 if not found then raise exception 'photo not found'; end if;
 return result;
end $$;
create function public.save_couple_memory(p_couple_id uuid,p_id uuid,p_jpeg text) returns uuid
language plpgsql security definer set search_path='' as $$
declare bytes bytea; old private.couple_memories%rowtype; cid uuid; actor uuid:=auth.uid();
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 select c.id into cid from public.couples c join private.active_members m on m.couple_id=c.id where c.id=p_couple_id and c.status='active' and m.user_id=actor for update of c;
 if cid is null then raise exception 'active couple required'; end if;
 if exists(select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'interaction paused'; end if;
 if p_id is null or p_jpeg is null or char_length(p_jpeg) not between 8 and 163840 or p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid photo'; end if;
 bytes:=decode(p_jpeg,'base64');
 if octet_length(bytes) not between 4 and 122880 or substring(bytes from 1 for 2)<>decode('ffd8','hex') or substring(bytes from octet_length(bytes)-1 for 2)<>decode('ffd9','hex') then raise exception 'invalid photo'; end if;
 select * into old from private.couple_memories where id=p_id;
 if found then
  if old.author_id<>actor or old.couple_id<>cid or old.jpeg<>bytes then raise exception 'request mismatch'; end if;
  return old.id;
 end if;
 -- Serialize the small global storage cap to prevent concurrent overrun.
 perform pg_catalog.pg_advisory_xact_lock(762021531::bigint);
 if (select count(*) from private.couple_memories where couple_id=cid)>=30 then raise exception 'album full'; end if;
 if (select count(*) from private.couple_memories where author_id=actor and created_at>now()-interval '1 minute')>=5 then raise exception 'slow down'; end if;
 if (select coalesce(sum(octet_length(jpeg)),0) from private.couple_memories)+octet_length(bytes)>33554432 then raise exception 'photo storage full'; end if;
 insert into private.couple_memories(id,couple_id,author_id,jpeg) values(p_id,cid,actor,bytes);
 return p_id;
end $$;
create function public.delete_couple_memory(p_couple_id uuid,p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 delete from private.couple_memories where id=p_id and couple_id=p_couple_id and author_id=auth.uid();
 if not found then raise exception 'photo not found'; end if;
end $$;
revoke all on function public.list_couple_memories(uuid),public.read_couple_memory(uuid,uuid),public.save_couple_memory(uuid,uuid,text),public.delete_couple_memory(uuid,uuid) from public,anon,authenticated;
grant execute on function public.list_couple_memories(uuid),public.read_couple_memory(uuid,uuid),public.save_couple_memory(uuid,uuid,text),public.delete_couple_memory(uuid,uuid) to authenticated;
notify pgrst,'reload schema';

-- Independent non-explicit intimacy/boundaries feature. A new declaration is
-- necessary even if the user completed the retired global onboarding gate.
create table private.couple_intimacy_preferences (
 couple_id uuid not null references public.couples(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 topics text[] not null check(cardinality(topics) between 0 and 4 and topics <@ array['affection','conversation','date','boundaries']::text[]),
 declared_at timestamptz not null default now(),
 declaration_version integer not null default 1 check(declaration_version=1),
 primary key(couple_id,user_id)
);
alter table private.couple_intimacy_preferences enable row level security;
revoke all on private.couple_intimacy_preferences from public,anon,authenticated;
create function public.get_couple_intimacy(p_couple_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare own text[]; partner text[]; both_ready boolean;
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 select topics into own from private.couple_intimacy_preferences where couple_id=p_couple_id and user_id=auth.uid();
 select p.topics into partner from private.couple_intimacy_preferences p join private.active_members m on m.user_id=p.user_id and m.couple_id=p.couple_id where p.couple_id=p_couple_id and p.user_id<>auth.uid();
 both_ready:=own is not null and partner is not null and not exists(select 1 from private.active_members where couple_id=p_couple_id and game_paused);
 return jsonb_build_object('enabled',own is not null,'bothReady',both_ready,'mine',coalesce(own,array[]::text[]),'shared',case when both_ready then array(select distinct t from unnest(own) t where t=any(partner) order by t) else array[]::text[] end);
end $$;
create function public.set_couple_intimacy(p_couple_id uuid,p_enable boolean,p_adult_declared boolean,p_topics text[]) returns void
language plpgsql security definer set search_path='' as $$
declare cid uuid; actor uuid:=auth.uid(); normalized text[];
begin
 if not private.loveos_memory_member(p_couple_id) then raise exception 'active couple required'; end if;
 select c.id into cid from public.couples c join private.active_members m on m.couple_id=c.id where c.id=p_couple_id and c.status='active' and m.user_id=actor for update of c;
 if cid is null then raise exception 'active couple required'; end if;
 if p_enable is false then
  delete from private.couple_intimacy_preferences where couple_id=cid and user_id=actor;
  return;
 end if;
 if p_enable is distinct from true or p_adult_declared is distinct from true then raise exception 'adult declaration required'; end if;
 if exists(select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'interaction paused'; end if;
 if p_topics is null or cardinality(p_topics)>4 or array_position(p_topics,null) is not null or not(p_topics <@ array['affection','conversation','date','boundaries']::text[]) then raise exception 'invalid topics'; end if;
 select array(select distinct t from unnest(p_topics) t order by t) into normalized;
 insert into private.couple_intimacy_preferences(couple_id,user_id,topics) values(cid,actor,normalized)
 on conflict(couple_id,user_id) do update set topics=excluded.topics,declared_at=now();
end $$;
revoke all on function public.get_couple_intimacy(uuid),public.set_couple_intimacy(uuid,boolean,boolean,text[]) from public,anon,authenticated;
grant execute on function public.get_couple_intimacy(uuid),public.set_couple_intimacy(uuid,boolean,boolean,text[]) to authenticated;
notify pgrst,'reload schema';

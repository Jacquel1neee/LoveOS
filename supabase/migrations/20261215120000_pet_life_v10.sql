-- Additive shared life state. Existing XP, adoption, LC ledger and deletion lifecycle unchanged.
alter table private.couple_play
 add column life_revision bigint not null default 0 check(life_revision>=0),
 add column life_stats integer[] not null default array[80,80,80,80] check(array_length(life_stats,1)=4 and 0<=all(life_stats) and 100>=all(life_stats)),
 add column life_day date,
 add column life_a integer not null default 0 check(life_a between 0 and 31),
 add column life_b integer not null default 0 check(life_b between 0 and 31),
 add column life_stars integer not null default 0 check(life_stars between 0 and 1000000),
 add column life_items text[] not null default '{}' check(life_items <@ array['hat','rug','toy','forest','beach']::text[]),
 add column life_hat boolean not null default false,
 add column life_rug boolean not null default false,
 add column life_flowers integer not null default 0 check(life_flowers between 0 and 30),
 add column life_trips integer not null default 0 check(life_trips between 0 and 1000000),
 add column life_place text not null default 'home' check(life_place in ('home','forest','beach'));
create function public.get_pet_life(p_couple_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare base jsonb; s private.couple_play%rowtype; today date:=(now() at time zone 'utc')::date; stats integer[]; days integer; slot integer;
begin
 base:=public.get_couple_pet(p_couple_id);
 if base->>'species' is null then raise exception 'adopt pet first'; end if;
 slot:=(base->>'self')::integer;
 select * into strict s from private.couple_play where couple_id=p_couple_id;
 days:=least(10,greatest(0,today-coalesce(s.life_day,today)));
 select array_agg(greatest(20,v-days*8) order by n) into stats from unnest(s.life_stats) with ordinality as t(v,n);
 return jsonb_build_object('revision',s.life_revision,'stats',stats,'stars',s.life_stars,'items',s.life_items,'hat',s.life_hat,'rug',s.life_rug,'flowers',s.life_flowers,'trips',s.life_trips,'place',s.life_place,'mine',case when s.life_day=today then case when slot=1 then s.life_a else s.life_b end else 0 end,'partner',case when s.life_day=today then case when slot=1 then s.life_b else s.life_a end else 0 end,'paused',(base->>'paused')::boolean);
end; $$;
create function public.mutate_pet_life(p_couple_id uuid,p_action text,p_item text,p_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cid uuid; slot integer; s private.couple_play%rowtype; today date:=(now() at time zone 'utc')::date; days integer; idx integer; mask integer; price integer;
begin
 if not coalesce(public.is_verified_account(),false) then raise exception 'verified account required'; end if;
 select c.id,case when c.first_user=actor then 1 else 2 end into cid,slot from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active' where m.user_id=actor and actor in(c.first_user,c.second_user) for update of c;
 if cid is null or cid is distinct from p_couple_id then raise exception 'active couple required'; end if;
 if exists(select 1 from private.active_members where couple_id=cid and game_paused) then raise exception 'play paused'; end if;
 select * into s from private.couple_play where couple_id=cid for update;
 if not found or s.pet_species is null then raise exception 'adopt pet first'; end if;
 if p_revision is distinct from s.life_revision then raise exception 'stale pet life'; end if;
 days:=least(10,greatest(0,today-coalesce(s.life_day,today)));
 if s.life_day is distinct from today then
  select array_agg(greatest(20,v-days*8) order by n) into s.life_stats from unnest(s.life_stats) with ordinality as t(v,n);
  s.life_day:=today;s.life_a:=0;s.life_b:=0;
 end if;
 idx:=case p_action when 'feed' then 1 when 'wash' then 2 when 'play' then 3 when 'rest' then 4 when 'garden' then 5 else 0 end;
 if idx>0 then
  mask:=1 << (idx-1);
  if ((case when slot=1 then s.life_a else s.life_b end) & mask)<>0 then raise exception 'already done today'; end if;
  if slot=1 then s.life_a:=s.life_a|mask; else s.life_b:=s.life_b|mask; end if;
  if idx<5 then s.life_stats[idx]:=least(100,s.life_stats[idx]+25); else s.life_flowers:=least(30,s.life_flowers+1); end if;
  s.life_stars:=least(1000000,s.life_stars+2);
 elsif p_action='buy' then
  price:=case p_item when 'hat' then 8 when 'rug' then 12 when 'toy' then 10 when 'forest' then 16 when 'beach' then 20 else null end;
  if price is null or p_item=any(s.life_items) then raise exception 'invalid item'; end if;
  if s.life_stars<price then raise exception 'not enough stars'; end if;
  s.life_stars:=s.life_stars-price;s.life_items:=array_append(s.life_items,p_item);
 elsif p_action='equip' then
  if p_item is null or p_item not in ('hat','rug') or not(p_item=any(s.life_items)) then raise exception 'item not owned'; end if;
  if p_item='hat' then s.life_hat:=not s.life_hat; else s.life_rug:=not s.life_rug; end if;
 elsif p_action='travel' then
  if p_item is null or p_item not in ('home','forest','beach') or (p_item<>'home' and not(p_item=any(s.life_items))) then raise exception 'destination locked'; end if;
  if p_item<>s.life_place and p_item<>'home' then s.life_trips:=least(1000000,s.life_trips+1);end if;s.life_place:=p_item;
 else raise exception 'invalid life action'; end if;
 update private.couple_play set life_revision=s.life_revision+1,life_stats=s.life_stats,life_day=s.life_day,life_a=s.life_a,life_b=s.life_b,life_stars=s.life_stars,life_items=s.life_items,life_hat=s.life_hat,life_rug=s.life_rug,life_flowers=s.life_flowers,life_trips=s.life_trips,life_place=s.life_place where couple_id=cid;
 return public.get_pet_life(cid);
end; $$;
revoke all on function public.get_pet_life(uuid),public.mutate_pet_life(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.get_pet_life(uuid),public.mutate_pet_life(uuid,text,text,bigint) to authenticated;
notify pgrst,'reload schema';

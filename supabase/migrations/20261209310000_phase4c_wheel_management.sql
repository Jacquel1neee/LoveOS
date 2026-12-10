create function public.create_challenge_wheel(p_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 120 then
    raise exception 'invalid challenge wheel';
  end if;
  couple:=private.lock_punishment_couple();
  insert into public.challenge_wheels(id,couple_id,creator_user_id,name)
  values(result,couple,actor,btrim(p_name));
  return result;
end;
$$;

create function public.add_challenge_wheel_entry(
  p_wheel_id uuid,
  p_template_id text,
  p_name text,
  p_weight integer
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); wheel public.challenge_wheels%rowtype; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 120
     or p_weight not between 1 and 100 then
    raise exception 'invalid challenge wheel entry';
  end if;
  select * into wheel
  from public.challenge_wheels w
  where w.id=p_wheel_id
  for update;
  if not found or wheel.couple_id not in(select id from public.my_couple())
     or wheel.creator_user_id<>actor then
    raise exception 'challenge wheel unavailable';
  end if;
  insert into public.challenge_wheel_entries(id,wheel_id,couple_id,template_id,name,weight)
  values(result,p_wheel_id,wheel.couple_id,p_template_id,btrim(p_name),p_weight);
  return result;
end;
$$;

revoke all on function public.create_challenge_wheel(text) from public,anon;
revoke all on function public.add_challenge_wheel_entry(uuid,text,text,integer) from public,anon;
grant execute on function public.create_challenge_wheel(text) to authenticated;
grant execute on function public.add_challenge_wheel_entry(uuid,text,text,integer) to authenticated;

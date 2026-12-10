create or replace function public.create_repair_session(
  p_topic text,
  p_message text,
  p_proposed_time text,
  p_issue_category text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; partner uuid; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_topic,''))) not between 1 and 120
     or char_length(coalesce(p_message,''))>2000
     or char_length(coalesce(p_proposed_time,''))>500
     or p_issue_category not in (
       'arguments','cold_war','misunderstandings','emotional_distance','communication',
       'companionship','work_stress','trust','jealousy','broken_promises','financial',
       'loss_of_romance','long_distance','different_expectations','personal_boundaries',
       'intimacy','relationship_maintenance','custom'
     ) then raise exception 'invalid repair invitation'; end if;
  couple:=private.lock_repair_couple();
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=couple;
  insert into public.repair_sessions(
    id,couple_id,initiator_user_id,recipient_user_id,topic,message,proposed_time,
    issue_category,state,expires_at
  ) values(
    result,couple,actor,partner,btrim(p_topic),coalesce(p_message,''),
    coalesce(p_proposed_time,''),p_issue_category,'pending',now()+interval '30 days'
  );
  return result;
end;
$$;

revoke all on function public.create_repair_session(text,text,text,text) from public,anon;
grant execute on function public.create_repair_session(text,text,text,text) to authenticated;

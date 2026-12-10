create or replace function public.amend_love_agreement(
  p_agreement_id uuid,
  p_title text,
  p_description text,
  p_effective_date date,
  p_expiration_date date,
  p_daily_limit integer,
  p_weekly_limit integer,
  p_monthly_limit integer,
  p_max_event integer
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  source public.love_agreements%rowtype;
  new_id uuid := gen_random_uuid();
  next_version integer;
begin
  select * into source
  from public.love_agreements a
  where a.id=p_agreement_id
  for update;
  if not found or source.couple_id not in (select id from public.my_couple())
     or source.status not in ('active','suspended')
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,'')) > 2000
     or p_daily_limit not between 0 and 100000
     or p_weekly_limit not between 0 and 100000
     or p_monthly_limit not between 0 and 100000
     or p_max_event not between 0 and 10000 then
    raise exception 'agreement cannot be amended';
  end if;
  select coalesce(max(a.version),0)+1 into next_version
  from public.love_agreements a
  where a.couple_id=source.couple_id;
  insert into public.love_agreements (
    id,couple_id,title,description,version,creator_user_id,effective_date,
    expiration_date,status,daily_deduction_limit,weekly_deduction_limit,
    monthly_deduction_limit,maximum_deduction_per_event
  ) values (
    new_id,source.couple_id,btrim(p_title),coalesce(p_description,''),next_version,
    actor,p_effective_date,p_expiration_date,'draft',p_daily_limit,p_weekly_limit,
    p_monthly_limit,p_max_event
  );
  insert into public.love_agreement_rules (
    agreement_id,couple_id,template_id,category,name,description,
    applicable_participants,deduction_lc,challenge_recommendation,severity,
    effective_start,effective_end,status
  )
  select new_id,couple_id,template_id,category,name,description,
    applicable_participants,deduction_lc,challenge_recommendation,severity,
    effective_start,effective_end,'draft'
  from public.love_agreement_rules
  where agreement_id=source.id;
  return new_id;
end;
$$;

revoke all on function public.amend_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer)
  from public,anon;
grant execute on function public.amend_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer)
  to authenticated;

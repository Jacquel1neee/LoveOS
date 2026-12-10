create or replace function public.create_love_agreement(
  p_idempotency_key uuid,
  p_title text,
  p_description text,
  p_effective_date date,
  p_expiration_date date,
  p_daily_limit integer,
  p_weekly_limit integer,
  p_monthly_limit integer,
  p_max_event integer,
  p_rules jsonb
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  agreement_id uuid := gen_random_uuid();
  request private.love_agreement_requests%rowtype;
  next_version integer;
  rule jsonb;
  category text;
  severity text;
  deduction integer;
  participant text;
  participant_count integer;
begin
  if p_idempotency_key is null
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,'')) > 2000
     or p_rules is null or jsonb_typeof(p_rules) <> 'array'
     or jsonb_array_length(p_rules) not between 1 and 100
     or p_daily_limit not between 0 and 100000
     or p_weekly_limit not between 0 and 100000
     or p_monthly_limit not between 0 and 100000
     or p_max_event not between 0 and 10000
     or (p_expiration_date is not null and p_effective_date is not null and p_expiration_date < p_effective_date) then
    raise exception 'invalid love agreement';
  end if;
  couple := private.lock_love_agreement_couple();
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || p_idempotency_key::text, 0)
  );
  select * into request
  from private.love_agreement_requests r
  where r.actor_id = actor and r.idempotency_key = p_idempotency_key;
  if found then return request.agreement_id; end if;

  select coalesce(max(a.version),0)+1 into next_version
  from public.love_agreements a
  where a.couple_id=couple;

  insert into public.love_agreements (
    id,couple_id,title,description,version,creator_user_id,effective_date,
    expiration_date,status,daily_deduction_limit,weekly_deduction_limit,
    monthly_deduction_limit,maximum_deduction_per_event
  ) values (
    agreement_id,couple,btrim(p_title),coalesce(p_description,''),next_version,actor,
    p_effective_date,p_expiration_date,'draft',p_daily_limit,p_weekly_limit,
    p_monthly_limit,p_max_event
  );

  for rule in select value from jsonb_array_elements(p_rules)
  loop
    category := rule->>'category';
    severity := rule->>'severity';
    deduction := nullif(rule->>'deduction_lc','')::integer;
    if category not in (
      'honesty','communication','promises','punctuality','household','respect',
      'shared_plans','shared_spending','privacy','personal_boundaries',
      'relationship_maintenance','custom'
    ) or severity not in ('minor','moderate','serious','custom')
       or char_length(btrim(coalesce(rule->>'name',''))) not between 1 and 120
       or char_length(coalesce(rule->>'description','')) > 2000
       or deduction is null or deduction not between 0 and 10000
       or char_length(coalesce(rule->>'challenge_recommendation','')) > 500
       or jsonb_typeof(rule->'applicable_participants') <> 'array' then
      raise exception 'invalid agreement rule';
    end if;
    participant_count := 0;
    for participant in select value::text from jsonb_array_elements_text(rule->'applicable_participants')
    loop
      participant_count := participant_count + 1;
      if participant not in ('both','creator','partner') then
        raise exception 'invalid agreement participant';
      end if;
    end loop;
    if participant_count = 0 then raise exception 'invalid agreement participant'; end if;
    insert into public.love_agreement_rules (
      agreement_id,couple_id,template_id,category,name,description,
      applicable_participants,deduction_lc,challenge_recommendation,
      severity,effective_start,effective_end,status
    ) values (
      agreement_id,couple,nullif(rule->>'template_id',''),
      category,btrim(rule->>'name'),coalesce(rule->>'description',''),
      array(select value::text from jsonb_array_elements_text(rule->'applicable_participants')),
      deduction,coalesce(rule->>'challenge_recommendation',''),severity,
      nullif(rule->>'effective_start','')::date,
      nullif(rule->>'effective_end','')::date,'draft'
    );
  end loop;

  insert into private.love_agreement_requests(actor_id,idempotency_key,agreement_id)
  values (actor,p_idempotency_key,agreement_id);
  return agreement_id;
end;
$$;

revoke all on function public.create_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer,jsonb)
  from public,anon;
grant execute on function public.create_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer,jsonb)
  to authenticated;

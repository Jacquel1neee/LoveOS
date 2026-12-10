create table public.repair_improvement_plans (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  creator_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  goals jsonb not null,
  duration_days smallint not null check(duration_days between 1 and 30),
  state text not null check(state in ('proposed','active','paused','completed','withdrawn','declined')),
  mission_ids uuid[] not null default array[]::uuid[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.repair_improvement_approvals (
  plan_id uuid not null references public.repair_improvement_plans(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check(state in ('approved','declined')),
  decided_at timestamptz not null default now(),
  primary key(plan_id,approver_user_id)
);

create table public.repair_ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  ai_request_id uuid not null references public.ai_mediation_requests(id) on delete cascade,
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  description text not null default '' check(char_length(description)<=2000),
  duration_minutes smallint not null check(duration_minutes between 1 and 180),
  participant_type text not null check(participant_type in ('both','initiator','recipient')),
  state text not null check(state in ('proposed','approved','declined','mission_created','withdrawn')),
  mission_task_id uuid references public.mission_tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.repair_ai_suggestion_approvals (
  suggestion_id uuid not null references public.repair_ai_suggestions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  decided_at timestamptz not null default now(),
  primary key(suggestion_id,approver_user_id)
);

alter table public.repair_improvement_plans enable row level security;
alter table public.repair_improvement_approvals enable row level security;
alter table public.repair_ai_suggestions enable row level security;
alter table public.repair_ai_suggestion_approvals enable row level security;

revoke all on public.repair_improvement_plans,public.repair_improvement_approvals,
  public.repair_ai_suggestions,public.repair_ai_suggestion_approvals
  from public,anon,authenticated;
grant select on public.repair_improvement_plans,public.repair_improvement_approvals,
  public.repair_ai_suggestions,public.repair_ai_suggestion_approvals
  to authenticated;

create policy repair_improvement_plan_read on public.repair_improvement_plans
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_improvement_approval_read on public.repair_improvement_approvals
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_ai_suggestion_read on public.repair_ai_suggestions
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_ai_suggestion_approval_read on public.repair_ai_suggestion_approvals
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));

create function public.create_repair_improvement_plan(
  p_session_id uuid,
  p_title text,
  p_goals jsonb,
  p_duration_days integer
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); session public.repair_sessions%rowtype; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or p_goals is null or jsonb_typeof(p_goals)<> 'array'
     or jsonb_array_length(p_goals)>30
     or p_duration_days not between 1 and 30 then raise exception 'invalid repair improvement plan'; end if;
  select * into session
  from public.repair_sessions r
  where r.id=p_session_id and r.couple_id in(select id from public.my_couple());
  if not found or actor not in(session.initiator_user_id,session.recipient_user_id)
     or session.state not in('accepted','active','need_more_time') then
    raise exception 'repair improvement plan unavailable';
  end if;
  insert into public.repair_improvement_plans(
    id,session_id,couple_id,creator_user_id,title,goals,duration_days,state
  ) values(
    result,session.id,session.couple_id,actor,btrim(p_title),p_goals,p_duration_days,'proposed'
  );
  return result;
end;
$$;

create function public.approve_repair_improvement_plan(p_plan_id uuid,p_decline boolean default false)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); plan public.repair_improvement_plans%rowtype; approved integer;
begin
  select * into plan
  from public.repair_improvement_plans p
  where p.id=p_plan_id
  for update;
  if not found or plan.couple_id not in(select id from public.my_couple())
     or plan.state<> 'proposed' then raise exception 'repair improvement plan cannot be decided'; end if;
  insert into public.repair_improvement_approvals(plan_id,couple_id,approver_user_id,state)
  values(p_plan_id,plan.couple_id,actor,case when p_decline then 'declined' else 'approved' end)
  on conflict(plan_id,approver_user_id) do update set state=excluded.state,decided_at=now();
  if p_decline then
    update public.repair_improvement_plans set state='declined',updated_at=now() where id=plan.id;
    return;
  end if;
  select count(*) into approved
  from public.repair_improvement_approvals a
  where a.plan_id=plan.id and a.state='approved';
  if approved>=2 then
    update public.repair_improvement_plans set state='active',updated_at=now() where id=plan.id;
  end if;
end;
$$;

create function public.create_repair_ai_suggestion(
  p_ai_request_id uuid,
  p_title text,
  p_description text,
  p_duration_minutes integer,
  p_participant_type text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); ai_request public.ai_mediation_requests%rowtype; session public.repair_sessions%rowtype; result uuid:=gen_random_uuid();
begin
  select * into ai_request
  from public.ai_mediation_requests r
  where r.id=p_ai_request_id
  for update;
  if not found or ai_request.couple_id not in(select id from public.my_couple())
     or ai_request.state<> 'completed'
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,''))>2000
     or p_duration_minutes not between 1 and 180
     or p_participant_type not in('both','initiator','recipient') then
    raise exception 'AI repair suggestion unavailable';
  end if;
  select * into session
  from public.repair_sessions r
  where r.id=ai_request.session_id and r.couple_id=ai_request.couple_id;
  if actor not in(session.initiator_user_id,session.recipient_user_id) then
    raise exception 'AI repair suggestion unavailable';
  end if;
  insert into public.repair_ai_suggestions(
    id,ai_request_id,session_id,couple_id,created_by,title,description,
    duration_minutes,participant_type,state
  ) values(
    result,ai_request.id,session.id,session.couple_id,actor,btrim(p_title),
    coalesce(p_description,''),p_duration_minutes,p_participant_type,'proposed'
  );
  return result;
end;
$$;

create function public.approve_repair_ai_suggestion(p_suggestion_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); suggestion public.repair_ai_suggestions%rowtype; approved integer;
begin
  select * into suggestion
  from public.repair_ai_suggestions s
  where s.id=p_suggestion_id
  for update;
  if not found or suggestion.couple_id not in(select id from public.my_couple())
     or suggestion.state<> 'proposed' then
    raise exception 'AI repair suggestion cannot be approved';
  end if;
  insert into public.repair_ai_suggestion_approvals(suggestion_id,couple_id,approver_user_id)
  values(p_suggestion_id,suggestion.couple_id,actor)
  on conflict(suggestion_id,approver_user_id) do nothing;
  select count(*) into approved
  from public.repair_ai_suggestion_approvals a
  where a.suggestion_id=suggestion.id;
  if approved>=2 then
    update public.repair_ai_suggestions set state='approved',updated_at=now()
    where id=suggestion.id;
  end if;
end;
$$;

create function public.create_repair_ai_mission(p_suggestion_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); suggestion public.repair_ai_suggestions%rowtype; approved integer; partner uuid; mission_id uuid;
begin
  select * into suggestion
  from public.repair_ai_suggestions s
  where s.id=p_suggestion_id
  for update;
  if not found or suggestion.couple_id not in(select id from public.my_couple())
     or suggestion.state<> 'approved' or suggestion.mission_task_id is not null then
    raise exception 'AI repair suggestion cannot create mission';
  end if;
  select count(*) into approved
  from public.repair_ai_suggestion_approvals a
  where a.suggestion_id=suggestion.id;
  if approved<2 then raise exception 'AI repair suggestion is not mutually approved'; end if;
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=suggestion.couple_id;
  mission_id:=public.create_mission_task(
    partner,suggestion.title,suggestion.description,'relationship_improvement','easy',null,'normal',
    current_date,current_date+30,0,0,suggestion.description,
    '[]'::jsonb,'[{"key":"completion","label":"Completion","weight":100}]'::jsonb
  );
  update public.repair_ai_suggestions set state='mission_created',mission_task_id=mission_id,updated_at=now()
  where id=suggestion.id;
  update public.repair_improvement_plans set mission_ids=array_append(mission_ids,mission_id),updated_at=now()
  where session_id=suggestion.session_id and state='active';
  return mission_id;
end;
$$;

revoke all on public.repair_improvement_plans,public.repair_improvement_approvals,
  public.repair_ai_suggestions,public.repair_ai_suggestion_approvals
  from public,anon,authenticated;
grant select on public.repair_improvement_plans,public.repair_improvement_approvals,
  public.repair_ai_suggestions,public.repair_ai_suggestion_approvals
  to authenticated;

revoke all on function public.create_repair_improvement_plan(uuid,text,jsonb,integer) from public,anon;
revoke all on function public.approve_repair_improvement_plan(uuid,boolean) from public,anon;
revoke all on function public.create_repair_ai_suggestion(uuid,text,text,integer,text) from public,anon;
revoke all on function public.approve_repair_ai_suggestion(uuid) from public,anon;
revoke all on function public.create_repair_ai_mission(uuid) from public,anon;
grant execute on function public.create_repair_improvement_plan(uuid,text,jsonb,integer) to authenticated;
grant execute on function public.approve_repair_improvement_plan(uuid,boolean) to authenticated;
grant execute on function public.create_repair_ai_suggestion(uuid,text,text,integer,text) to authenticated;
grant execute on function public.approve_repair_ai_suggestion(uuid) to authenticated;
grant execute on function public.create_repair_ai_mission(uuid) to authenticated;
